using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class TopSellingItemDto
    {
        public string MenuItemName { get; set; } = string.Empty;
        public int TotalSold { get; set; }
    }

    public class RevenueChartDto
    {
        public string Date { get; set; } = string.Empty;
        public decimal Revenue { get; set; }
    }

    public class DashboardStatsDto
    {
        public decimal TotalRevenueToday { get; set; }
        public int TotalOrdersToday { get; set; }
        public int OccupiedTables { get; set; }
        public List<TopSellingItemDto> TopSellingItemsToday { get; set; } = new();
        public List<RevenueChartDto> RevenueByDate { get; set; } = new();
    }

    public class RevenueByDayDto
    {
        public string Date { get; set; } = string.Empty;
        public decimal Revenue { get; set; }
    }
}
