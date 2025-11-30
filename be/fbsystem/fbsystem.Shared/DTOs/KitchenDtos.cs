using fbsystem.Shared.Models;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class KdsItemDto
    {
        public int OrderItemId { get; set; }
        public int OrderId { get; set; }
        public string TableName { get; set; } = string.Empty;
        public string MenuItemName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public string? Notes { get; set; }
        public DateTime OrderTime { get; set; }
        public OrderItemStatus Status { get; set; }
    }

    public class UpdateOrderItemStatusDto
    {
        [Required]
        public OrderItemStatus NewStatus { get; set; }
    }
}
