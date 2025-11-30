using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Thu ngân,Admin,Quản lý")]
    public class PaymentsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IConfiguration _configuration;
        private readonly IHubContext<NotificationHub> _hubContext;

        public PaymentsController(ApplicationDbContext context, UserManager<ApplicationUser> userManager, IConfiguration configuration, IHubContext<NotificationHub> hubContext)
        {
            _context = context;
            _userManager = userManager;
            _configuration = configuration;
            _hubContext = hubContext;
        }

        [HttpPost]
        [Authorize(Roles = "Thu ngân,Admin,Quản lý")] 
        public async Task<IActionResult> CreatePayment(PaymentCreateDto paymentDto)
        {
            var cashierId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(cashierId))
            {
                return Unauthorized("Không thể xác định Thu ngân.");
            }
            var cashier = await _userManager.FindByIdAsync(cashierId);
            if (cashier == null)
            {
                return Unauthorized("Thu ngân không tồn tại.");
            }

            var order = await _context.Orders
                                .Include(o => o.Table) 
                                .FirstOrDefaultAsync(o => o.OrderId == paymentDto.OrderId);

            if (order == null) return NotFound($"Không tìm thấy Order ID {paymentDto.OrderId}.");

            if (order.Status != OrderStatus.Open)
            {
                return BadRequest("Order này không ở trạng thái 'Đang mở' để thanh toán.");
            }
            if (paymentDto.Amount < order.TotalPrice)
            {
                return BadRequest("Số tiền thanh toán không đủ.");
            }

            var newPayment = new Payment
            {
                OrderId = paymentDto.OrderId,
                Amount = paymentDto.Amount,
                PaymentMethod = paymentDto.PaymentMethod,
                PaymentTime = DateTime.UtcNow,
                CashierId = cashierId // Gán ID đã được kiểm tra
            };

            order.Status = OrderStatus.Paid;
            order.ClosedAt = newPayment.PaymentTime; 
            if (order.Table != null)
            {
                order.Table.Status = TableStatus.Available;
            }

            Customer? customerToUpdate = null; 
            if (order.CustomerId.HasValue) 
            {
                customerToUpdate = await _context.Customers.FindAsync(order.CustomerId.Value);
                if (customerToUpdate != null)
                {
                    decimal subtotalAfterDiscount = order.Subtotal - order.DiscountAmount;
                    int pointsEarned = (int)Math.Floor(subtotalAfterDiscount / 10000);

                    if (pointsEarned > 0)
                    {
                        customerToUpdate.LoyaltyPoints += pointsEarned;
                    }
                }
            }
            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                _context.Payments.Add(newPayment);

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                await _hubContext.Clients.Group("Cashier").SendAsync("RefreshOrders");
                await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");
                await _hubContext.Clients.Group("Dashboard").SendAsync("RefreshDashboard");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return StatusCode(StatusCodes.Status500InternalServerError, "Lỗi khi lưu thanh toán.");
            }

            var resultDto = new PaymentDto
            {
                PaymentId = newPayment.PaymentId,
                OrderId = newPayment.OrderId,
                Amount = newPayment.Amount,
                PaymentMethod = newPayment.PaymentMethod,
                PaymentTime = newPayment.PaymentTime,
                CashierUserName = cashier.UserName ?? "N/A"
            };

            return Ok(resultDto);
        }

        public class QrCodeDto
        {
            public string QrString { get; set; } = string.Empty;
            public int OrderId { get; set; }
            public decimal Amount { get; set; }
        }

        [HttpGet("qr-code/{orderId}")]
        [Authorize(Roles = "Thu ngân,Admin,Quản lý")] 
        public async Task<ActionResult<QrCodeDto>> GenerateQrCode(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order == null)
            {
                return NotFound($"Không tìm thấy Order ID {orderId}.");
            }
            if (order.Status != OrderStatus.Open)
            {
                return BadRequest("Order này đã được thanh toán hoặc đã hủy.");
            }

            var bankBin = _configuration["VietQR:BankBin"];
            var accountNumber = _configuration["VietQR:AccountNumber"];
            var accountName = _configuration["VietQR:AccountName"];
            var template = _configuration["VietQR:Template"];

            if (string.IsNullOrEmpty(bankBin) || string.IsNullOrEmpty(accountNumber))
            {
                return StatusCode(500, "Thông tin ngân hàng (BIN/STK) chưa được cấu hình.");
            }

            int amount = (int)order.TotalPrice; 

            string addInfo = $"TT HD {order.OrderId}";

            string payload = $"00020101021238570010A00000072701270006{bankBin}01{accountNumber}0208QRIBFTTA5303704540{amount}5802VN62{addInfo.Length:D2}{Uri.EscapeDataString(addInfo)}6304";

            string qrString = $"https://api.vietqr.io/image/{bankBin}-{accountNumber}-{template}.png?amount={amount}&addInfo={Uri.EscapeDataString(addInfo)}&accountName={Uri.EscapeDataString(accountName)}";

            string qrDataString = $"00020101021238570010A00000072701270006{bankBin}01{accountNumber}0208QRIBFTTA5303704540{amount}5802VN62{addInfo.Length:D2}{Uri.EscapeDataString(addInfo)}";


            var qrCodeDto = new QrCodeDto
            {
                QrString = qrDataString,
                OrderId = order.OrderId,
                Amount = order.TotalPrice
            };

            return Ok(qrCodeDto);
        }
    }
}
