using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public class OrderItem
    {
        [Key]
        public int OrderItemId { get; set; }

        public int Quantity { get; set; }

        [Column(TypeName = "decimal(18, 2)")]
        public decimal PriceAtOrder { get; set; } // Giá tại thời điểm order

        [MaxLength(500)]
        public string? ItemNotes { get; set; } // "Không hành", "Ít cay"...

        public OrderItemStatus Status { get; set; } = OrderItemStatus.Pending;

        // Foreign Keys
        public int OrderId { get; set; }
        public int MenuItemId { get; set; }

        // Navigation properties
        public virtual Order? Order { get; set; }
        public virtual MenuItem? MenuItem { get; set; }
    }
}
