using fbsystem.Shared.Models;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class PaymentCreateDto
    {
        [Required]
        public int OrderId { get; set; }

        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "Số tiền phải lớn hơn 0.")]
        public decimal Amount { get; set; } // Số tiền khách trả (hoặc tổng tiền hóa đơn)

        [Required]
        public PaymentMethod PaymentMethod { get; set; } // Tiền mặt hoặc QR
    }

    public class PaymentDto
    {
        public int PaymentId { get; set; }
        public int OrderId { get; set; }
        public decimal Amount { get; set; }
        public PaymentMethod PaymentMethod { get; set; }
        public DateTime PaymentTime { get; set; }
        public string CashierUserName { get; set; } = string.Empty; // Tên thu ngân xử lý
    }
}
