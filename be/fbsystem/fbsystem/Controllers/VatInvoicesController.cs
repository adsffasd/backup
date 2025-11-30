using fbsystem.Data;
using fbsystem.Helpers;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using MailKit.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MimeKit;
using QuestPDF.Fluent;
using MailKit.Net.Smtp;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Thu ngân,Quản lý,Admin")]
    public class VatInvoicesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IConfiguration _configuration;

        public VatInvoicesController(ApplicationDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        [HttpPost]
        public async Task<IActionResult> CreateVatInvoice(VatInvoiceCreateDto invoiceDto)
        {
            // 1. Kiểm tra xem Order có tồn tại và đã thanh toán chưa
            var order = await _context.Orders.FindAsync(invoiceDto.OrderId);
            if (order == null)
            {
                return NotFound($"Không tìm thấy Order với ID {invoiceDto.OrderId}.");
            }
            if (order.Status != OrderStatus.Paid)
            {
                return BadRequest("Chỉ có thể xuất hóa đơn VAT cho các đơn hàng đã thanh toán.");
            }

            // 2. Kiểm tra xem Order này đã từng xuất HĐ VAT chưa
            var existingInvoice = await _context.VATInvoices.FirstOrDefaultAsync(v => v.OrderId == invoiceDto.OrderId);
            if (existingInvoice != null)
            {
                return BadRequest("Đơn hàng này đã được xuất hóa đơn VAT trước đó.");
            }

            // 3. Tạo bản ghi HĐ VAT mới
            var newVatInvoice = new VATInvoice
            {
                OrderId = invoiceDto.OrderId,
                CompanyName = invoiceDto.CompanyName,
                TaxId = invoiceDto.TaxId,
                CompanyAddress = invoiceDto.CompanyAddress,
                CustomerEmail = invoiceDto.CustomerEmail,
                CreatedAt = DateTime.UtcNow,
                Status = InvoiceStatus.Requested // Trạng thái ban đầu: Đã yêu cầu
            };

            _context.VATInvoices.Add(newVatInvoice);
            await _context.SaveChangesAsync();

            // Trả về 201 Created
            return CreatedAtAction(nameof(GetVatInvoiceById), new { id = newVatInvoice.VATInvoiceId }, newVatInvoice);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetVatInvoiceById(int id)
        {
            var invoice = await _context.VATInvoices.FindAsync(id);
            if (invoice == null)
            {
                return NotFound();
            }
            return Ok(invoice);
        }

        [HttpGet]
        [Authorize(Roles = "Admin,Quản lý")] 
        public async Task<ActionResult<IEnumerable<VATInvoice>>> GetVatInvoices([FromQuery] InvoiceStatus? status = null)
        {
            var query = _context.VATInvoices
                .Include(v => v.Order)
                    .ThenInclude(o => o.Table) 
                .Include(v => v.Order)
                    .ThenInclude(o => o.User) 
                .OrderByDescending(v => v.CreatedAt)
                .AsQueryable();

            if (status.HasValue)
            {
                query = query.Where(v => v.Status == status.Value);
            }

            var result = await query.Select(v => new VatInvoiceDto
            {
                VatInvoiceId = v.VATInvoiceId,
                OrderId = v.OrderId,
                CompanyName = v.CompanyName,
                TaxId = v.TaxId,
                CompanyAddress = v.CompanyAddress,
                CustomerEmail = v.CustomerEmail,
                CreatedAt = DateTime.SpecifyKind(v.CreatedAt, DateTimeKind.Utc),
                Status = v.Status,

                Order = v.Order == null ? null : new fbsystem.Shared.DTOs.OrderDto
                {
                    OrderId = v.Order.OrderId,
                    TotalAmount = v.Order.TotalPrice,
                    TableName = v.Order.Table != null ? v.Order.Table.Name : "N/A",
                    UserName = v.Order.User != null ? v.Order.User.UserName : "N/A",
                    //OrderTime = v.Order.CreatedAt,
                    OrderTime = DateTime.SpecifyKind(v.Order.CreatedAt, DateTimeKind.Utc),
                    Status = v.Order.Status,
                    TableId = v.Order.TableId
                }
            }).ToListAsync();

            return Ok(result);
        }

        [HttpPut("{id}/status")]
        [Authorize(Roles = "Admin,Quản lý, Thu ngân")]
        public async Task<IActionResult> UpdateVatInvoiceStatus(int id, [FromBody] InvoiceStatus newStatus)
        {
            if (newStatus != InvoiceStatus.Sent)
            {
                return BadRequest("Chỉ hỗ trợ cập nhật sang trạng thái 'Đã gửi'.");
            }

            var invoice = await _context.VATInvoices.FindAsync(id);
            if (invoice == null)
            {
                return NotFound("Không tìm thấy hóa đơn VAT.");
            }
            if (invoice.Status == InvoiceStatus.Sent)
            {
                return BadRequest("Hóa đơn này đã được gửi trước đó.");
            }

            var order = await _context.Orders
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.OrderId == invoice.OrderId);

            if (order == null)
            {
                return NotFound("Không tìm thấy đơn hàng gốc liên quan.");
            }

            var pdfDocument = new VatInvoiceDocument(invoice, order);
            byte[] pdfBytes = pdfDocument.GeneratePdf(); 

            try
            {
                var emailSettings = _configuration.GetSection("EmailSettings");
                var message = new MimeMessage();
                message.From.Add(new MailboxAddress("F&B System", emailSettings["FromEmail"]));
                message.To.Add(new MailboxAddress(invoice.CompanyName, invoice.CustomerEmail));
                message.Subject = $"Hóa đơn VAT cho Order #{invoice.OrderId}";

                var builder = new BodyBuilder();
                builder.HtmlBody = $"Kính gửi Quý công ty {invoice.CompanyName},<br><br>Chúng tôi xin gửi kèm hóa đơn VAT (PDF) cho đơn hàng #{invoice.OrderId} của quý khách.<br><br>Cảm ơn!";

                builder.Attachments.Add($"HoaDonVAT_{invoice.VATInvoiceId}.pdf", pdfBytes, new ContentType("application", "pdf"));
                message.Body = builder.ToMessageBody();

                using (var client = new SmtpClient())
                {
                    await client.ConnectAsync(emailSettings["SmtpServer"], int.Parse(emailSettings["Port"]), SecureSocketOptions.StartTls);
                    await client.AuthenticateAsync(emailSettings["FromEmail"], emailSettings["Password"]);
                    await client.SendAsync(message);
                    await client.DisconnectAsync(true);
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Gửi email thất bại: {ex.Message}");
            }

            invoice.Status = InvoiceStatus.Sent;
            await _context.SaveChangesAsync();

            return NoContent(); 
        }
    }
}
