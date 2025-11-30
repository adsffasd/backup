using fbsystem.Data;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,Quản lý")]
    public class DashboardController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        public DashboardController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet("stats")]
        public async Task<ActionResult<DashboardStatsDto>> GetDashboardStats()
        {
            var today = DateTime.UtcNow.Date;
            var tomorrow = today.AddDays(1);

            var paidOrdersToday = await _context.Orders
                .Where(o => o.Status == OrderStatus.Paid &&
                            o.ClosedAt >= today && o.ClosedAt < tomorrow)
                .ToListAsync();

            var totalRevenueToday = paidOrdersToday.Sum(o => o.TotalPrice);
            var totalOrdersToday = paidOrdersToday.Count;

            var occupiedTables = await _context.Tables
                .CountAsync(t => t.Status == TableStatus.Occupied);

            var topSellingItems = await _context.OrderItems
                .Include(oi => oi.MenuItem)
                .Where(oi => oi.Order!.Status == OrderStatus.Paid &&
                             oi.Order.ClosedAt >= today &&
                             oi.Order.ClosedAt < tomorrow)
                .GroupBy(oi => oi.MenuItem!.Name)
                .Select(g => new TopSellingItemDto
                {
                    MenuItemName = g.Key,
                    TotalSold = g.Sum(oi => oi.Quantity)
                })
                .OrderByDescending(dto => dto.TotalSold)
                .Take(5)
                .ToListAsync();

            var sevenDaysAgo = today.AddDays(-6);
            var revenueData = await _context.Orders
                .Where(o => o.Status == OrderStatus.Paid && o.ClosedAt >= sevenDaysAgo)
                .ToListAsync(); // Tải về RAM để GroupBy ngày cho dễ xử lý múi giờ

            var chartData = new List<RevenueChartDto>();
            for (int i = 0; i < 7; i++)
            {
                var date = sevenDaysAgo.AddDays(i);
                // Tính tổng tiền của từng ngày
                var revenue = revenueData
                    .Where(o => o.ClosedAt.HasValue && o.ClosedAt.Value.Date == date)
                    .Sum(o => o.TotalPrice);

                chartData.Add(new RevenueChartDto
                {
                    Date = date.ToString("dd/MM"),
                    Revenue = revenue
                });
            }

            var stats = new DashboardStatsDto
            {
                TotalRevenueToday = totalRevenueToday,
                TotalOrdersToday = totalOrdersToday,
                OccupiedTables = occupiedTables,
                TopSellingItemsToday = topSellingItems,
                RevenueByDate = chartData
            };

            return Ok(stats);
        }

        [HttpGet("revenue-over-time")]
        public async Task<ActionResult<IEnumerable<RevenueByDayDto>>> GetRevenueOverTime([FromQuery] int days = 7)
        {
            if (days <= 0) days = 7;
            if (days > 90) days = 90; 

            var today = DateTime.Today;
            var startDate = today.AddDays(-days + 1); 

            var paidOrders = await _context.Orders
                .Where(o => o.Status == OrderStatus.Paid &&
                            o.ClosedAt >= startDate && o.ClosedAt < today.AddDays(1))
                .ToListAsync();

            var revenueByDay = paidOrders
                .GroupBy(o => o.ClosedAt.Value.Date) // Nhóm theo ngày
                .Select(g => new RevenueByDayDto
                {
                    Date = g.Key.ToString("dd/MM"), // Định dạng ngày "31/10"
                    Revenue = g.Sum(o => o.TotalPrice) // Tính tổng doanh thu của ngày đó
                })
                .OrderBy(r => r.Date) // Sắp xếp theo ngày
                .ToList();

            var allDays = Enumerable.Range(0, days)
                .Select(i => startDate.AddDays(i).ToString("dd/MM"));

            var finalReport = allDays
                .GroupJoin(revenueByDay, // Kết hợp allDays
                           dayString => dayString,  // Khóa từ allDays
                           revenueData => revenueData.Date, // Khóa từ revenueByDay
                           (dayString, revenueGroup) => new RevenueByDayDto
                           {
                               Date = dayString,
                               // Nếu ngày đó có doanh thu thì lấy, không thì trả về 0
                               Revenue = revenueGroup.FirstOrDefault()?.Revenue ?? 0
                           })
                .OrderBy(r => DateTime.ParseExact(r.Date + "/" + today.Year, "dd/MM/yyyy", null)) // Sắp xếp lại cho đúng thứ tự ngày
                .ToList();


            return Ok(finalReport);
        }
    }
}
