using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public enum OrderStatus
    {
        Open, 
        Paid, //thanh toan
        Cancelled //huy
    }

    public class Order
    {
        [Key]
        public int OrderId { get; set; }

        public DateTime CreatedAt { get; set; }

        public DateTime? ClosedAt { get; set; }

        [Column(TypeName = "decimal(18, 2)")]
        public decimal Subtotal { get; set; } = 0; 

        [Column(TypeName = "decimal(5, 4)")] 
        public decimal DiscountPercent { get; set; } = 0; 

        [Column(TypeName = "decimal(18, 2)")]
        public decimal DiscountAmount { get; set; } = 0; 

        [Column(TypeName = "decimal(18, 2)")]
        public decimal ServiceChargeAmount { get; set; } = 0; 

        [Column(TypeName = "decimal(18, 2)")]
        public decimal VatAmount { get; set; } = 0; 

        [Column(TypeName = "decimal(18, 2)")]
        public decimal TotalPrice { get; set; } = 0; 

        public OrderStatus Status { get; set; }

        // Foreign Keys
        public string UserId { get; set; } = string.Empty; // Nhân viên tạo order
        public int TableId { get; set; }

        public int? CustomerId { get; set; }
        public virtual Customer? Customer { get; set; }

        // Navigation properties
        public virtual ApplicationUser? User { get; set; }
        public virtual Table? Table { get; set; }
        public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();
    }
}
