using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class ShiftReportDto
    {
        public string CashierName { get; set; } = string.Empty;
        public string ShiftName { get; set; } = string.Empty;
        public DateTime ClockInTime { get; set; }
        public DateTime? ClockOutTime { get; set; }

        // Thông tin Doanh thu
        public decimal TotalCash { get; set; } 
        public decimal TotalQr { get; set; }  
        public decimal TotalAmount { get; set; } 
        public int TotalOrders { get; set; }
    }
}
