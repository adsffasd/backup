using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using MimeKit;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class TablesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IHubContext<NotificationHub> _hubContext;
        private readonly IConfiguration _configuration;

        public TablesController(
            ApplicationDbContext context,
            IHubContext<NotificationHub> hubContext,
            IConfiguration configuration)
        {
            _context = context;
            _hubContext = hubContext;
            _configuration = configuration;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<TableDto>>> GetTables()
        {
            var tables = await _context.Tables
                .Select(t => new TableDto
                {
                    TableId = t.TableId,
                    Name = t.Name,
                    Status = t.Status,
                    IsAvailable = t.IsAvailable,
                    ReservationName = t.ReservationName,
                    ReservationPhone = t.ReservationPhone,
                    ReservationTime = t.ReservationTime.HasValue
                        ? DateTime.SpecifyKind(t.ReservationTime.Value, DateTimeKind.Utc)
                        : null,
                    GuestCount = t.GuestCount
                }).ToListAsync();
            return Ok(tables);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<TableDto>> GetTableById(int id)
        {
            var t = await _context.Tables.FindAsync(id);
            if (t == null) return NotFound("Không tìm thấy bàn.");

            return Ok(new TableDto
            {
                TableId = t.TableId,
                Name = t.Name,
                Status = t.Status,
                IsAvailable = t.IsAvailable,
                ReservationName = t.ReservationName,
                ReservationPhone = t.ReservationPhone,
                ReservationTime = t.ReservationTime.HasValue
                        ? DateTime.SpecifyKind(t.ReservationTime.Value, DateTimeKind.Utc)
                        : null,
                GuestCount = t.GuestCount
            });
        }

        [HttpPost("{id}/reserve")]
        [Authorize(Roles = "Admin,Quản lý")]
        public async Task<IActionResult> ReserveTable(int id, [FromBody] TableReservationDto dto)
        {
            var table = await _context.Tables.FindAsync(id);
            if (table == null) return NotFound();

            if (table.Status != TableStatus.Available) return BadRequest("Bàn không trống.");

            // Cập nhật trạng thái sang Reserved (Vàng)
            table.Status = TableStatus.Reserved;
            table.ReservationName = dto.CustomerName;
            table.ReservationPhone = dto.PhoneNumber;
            table.ReservationTime = dto.ReservationTime;
            table.GuestCount = dto.GuestCount;

            await _context.SaveChangesAsync();

            // Bắn SignalR để POS đổi màu ngay lập tức
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");

            // Gửi Email (chạy ngầm)
            if (!string.IsNullOrEmpty(dto.Email))
            {
                _ = Task.Run(() => SendReservationEmail(dto.Email, dto, table.Name));
            }

            return Ok(new { message = "Đặt bàn thành công" });
        }

        // --- API HỦY ĐẶT (MỚI) ---
        [HttpPost("{id}/unreserve")]
        [Authorize(Roles = "Admin,Quản lý")]
        public async Task<IActionResult> UnreserveTable(int id)
        {
            var table = await _context.Tables.FindAsync(id);
            if (table == null) return NotFound();

            if (table.Status != TableStatus.Reserved) return BadRequest("Bàn chưa được đặt.");

            // Reset về Trống
            table.Status = TableStatus.Available;
            table.ReservationName = null;
            table.ReservationPhone = null;
            table.ReservationTime = null;
            table.GuestCount = null;

            await _context.SaveChangesAsync();

            // Bắn SignalR
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");

            return Ok(new { message = "Đã hủy đặt bàn." });
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<TableDto>> CreateTable(TableCreateDto tableDto)
        {
            var newTable = new Table { Name = tableDto.Name, Status = TableStatus.Available };
            _context.Tables.Add(newTable);
            await _context.SaveChangesAsync();

            // SignalR để cập nhật danh sách bàn cho mọi người
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");

            return CreatedAtAction(nameof(GetTables), new { id = newTable.TableId }, new TableDto
            {
                TableId = newTable.TableId,
                Name = newTable.Name,
                Status = newTable.Status,
                IsAvailable = true
            });
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin, Quản lý")]
        public async Task<IActionResult> UpdateTableName(int id, TableCreateDto tableDto)
        {
            var table = await _context.Tables.FindAsync(id); 
            if (table == null) return NotFound("Không tìm thấy bàn");

            table.Name = tableDto.Name;
            await _context.SaveChangesAsync();
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");
            return NoContent();
        }

        [HttpPatch("{id}/toggle-availability")]
        [Authorize(Roles = "Admin, Quản lý")]
        public async Task<IActionResult> ToggleAvailability(int id)
        {
            var table = await _context.Tables.FindAsync(id);
            if (table == null) return NotFound("Không tìm thấy bàn");

            if(table.Status == TableStatus.Occupied)
            {
                return BadRequest("Không thể ẩn bàn đang có khách phục vụ");
            }

            if (table.Status == TableStatus.Available)
            {
                table.Status = TableStatus.Reserved;
            }
            else
            {
                table.Status = TableStatus.Available;
            }

            await _context.SaveChangesAsync();
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");
            return Ok(new { tableId = table.TableId, newStatus = table.IsAvailable });
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteTable(int id)
        {
            var table = await _context.Tables.FindAsync(id);
            if (table == null) return NotFound("Không tìm thấy bàn");

            if(table.Status != TableStatus.Available)
            {
                return BadRequest("Chỉ xóa được bàn ở trạng thái trống");
            }
            _context.Tables.Remove(table);
            await _context.SaveChangesAsync();
            await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");
            return NoContent();
        }
        private async Task SendReservationEmail(string toEmail, TableReservationDto dto, string tableName)
        {
            try
            {
                var emailSettings = _configuration.GetSection("EmailSettings");
                var message = new MimeMessage();
                message.From.Add(new MailboxAddress("F&B System", emailSettings["FromEmail"]));
                message.To.Add(new MailboxAddress(dto.CustomerName, toEmail));
                message.Subject = "Xác nhận Đặt bàn";
                message.Body = new TextPart("html") { Text = $"<h3>Xác nhận đặt bàn/phòng {tableName} lúc {dto.ReservationTime:HH:mm dd/MM}</h3>" };

                using var client = new SmtpClient();
                await client.ConnectAsync(emailSettings["SmtpServer"], int.Parse(emailSettings["Port"]), SecureSocketOptions.StartTls);
                await client.AuthenticateAsync(emailSettings["FromEmail"], emailSettings["Password"]);
                await client.SendAsync(message);
                await client.DisconnectAsync(true);
            }
            catch (Exception ex) { Console.WriteLine("Lỗi mail: " + ex.Message); }
        }
    }
}
