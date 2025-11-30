using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public enum PaymentMethod
    {
        Cash,
        QrTransfer
    }

    public class Payment
    {
        [Key]
        public int PaymentId { get; set; }

        [Column(TypeName = "decimal(18, 2)")]
        public decimal Amount { get; set; }

        public PaymentMethod PaymentMethod { get; set; }

        public DateTime PaymentTime { get; set; }

        // Foreign Keys
        public int OrderId { get; set; }
        public string CashierId { get; set; } = string.Empty; // ID của nhân viên thu ngân

        // Navigation properties
        public virtual Order? Order { get; set; }
        public virtual ApplicationUser? Cashier { get; set; }
    }
}
