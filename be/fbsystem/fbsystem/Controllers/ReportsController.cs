using fbsystem.Data;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ReportsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        public ReportsController(ApplicationDbContext context, UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _userManager = userManager;
        }

        [HttpGet("preview")]
        [Authorize(Roles = "Thu ngân,Admin,Quản lý")] // Cho phép Thu ngân, Quản lý, Admin xem
        public async Task<ActionResult<ShiftReportDto>> GetShiftReportPreview()
        {
            // 1. Lấy UserId của người đang gọi API
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
            {
                return Unauthorized("Không thể xác định người dùng.");
            }
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
            {
                return Unauthorized("Người dùng không tồn tại.");
            }

            // 2. Tìm phiên làm việc (WorkSession) đang mở
            var openSession = await _context.WorkSessions
                .Include(ws => ws.Shift) // Lấy thông tin Ca làm
                .Where(ws => ws.UserId == userId && ws.ClockOutTime == null)
                .OrderByDescending(ws => ws.ClockInTime)
                .FirstOrDefaultAsync();

            if (openSession == null)
            {
                return BadRequest("Không tìm thấy phiên làm việc (WorkSession) nào đang mở.");
            }

            // 3. Tính toán doanh thu trong ca
            var paymentsInSession = await _context.Payments
                .Where(p => p.CashierId == userId &&
                            p.PaymentTime >= openSession.ClockInTime) // Tính từ lúc vào ca
                .ToListAsync();

            decimal totalCash = paymentsInSession
                .Where(p => p.PaymentMethod == PaymentMethod.Cash)
                .Sum(p => p.Amount);

            decimal totalQr = paymentsInSession
                .Where(p => p.PaymentMethod == PaymentMethod.QrTransfer)
                .Sum(p => p.Amount);

            decimal totalAmount = totalCash + totalQr;
            int totalOrders = paymentsInSession.Select(p => p.OrderId).Distinct().Count();

            // 4. Tạo và trả về DTO báo cáo
            var reportDto = new ShiftReportDto
            {
                CashierName = user.UserName ?? "N/A",
                ShiftName = openSession.Shift?.Name ?? "N/A",
                ClockInTime = DateTime.SpecifyKind(openSession.ClockInTime, DateTimeKind.Utc),
                ClockOutTime = null, // Quan trọng: KHÔNG đóng ca, trả về null
                TotalCash = totalCash,
                TotalQr = totalQr,
                TotalAmount = totalAmount,
                TotalOrders = totalOrders
            };

            return Ok(reportDto);
        }

        [HttpGet("sales-history")]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân")] // Chỉ Admin/Quản lý được xem
        public async Task<ActionResult<IEnumerable<OrderDto>>> GetSalesHistory(
            [FromQuery] string startDate,
            [FromQuery] string endDate)
        {
            if (!DateTime.TryParse(startDate, out var parsedStartDate) ||
                !DateTime.TryParse(endDate, out var parsedEndDate))
            {
                return BadRequest("Định dạng ngày tháng không hợp lệ. Vui lòng dùng YYYY-MM-DD.");
            }

            // Đảm bảo endDate tính đến hết ngày
            var endDateInclusive = parsedEndDate.AddDays(1);

            var orders = await _context.Orders
                .Where(o => o.Status == OrderStatus.Paid && 
                            o.ClosedAt >= parsedStartDate &&
                            o.ClosedAt < endDateInclusive)
                .Include(o => o.Table)
                .Include(o => o.User)  
                .OrderByDescending(o => o.ClosedAt) 
                .Select(o => new OrderDto 
                {
                    OrderId = o.OrderId,
                    TableId = o.TableId,
                    TableName = o.Table != null ? o.Table.Name : "N/A",
                    OrderTime = DateTime.SpecifyKind(o.CreatedAt, DateTimeKind.Utc),
                    TotalAmount = o.TotalPrice,
                    Status = o.Status,
                    UserName = o.User != null ? o.User.UserName ?? "N/A" : "N/A",
                    // Chúng ta không cần OrderItems cho danh sách tóm tắt này
                    OrderItems = new List<OrderItemDto>()
                })
                .ToListAsync();

            // 3. Trả về kết quả
            return Ok(orders);
        }
    }
}
