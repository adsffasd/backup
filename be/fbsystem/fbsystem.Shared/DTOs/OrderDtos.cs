using fbsystem.Shared.Models;
using System.ComponentModel.DataAnnotations;

namespace fbsystem.Shared.DTOs
{
    public class OrderItemDto
    {
        public int OrderItemId { get; set; }
        public int MenuItemId { get; set; }
        public string MenuItemName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal PriceAtOrder { get; set; }
        public string? Notes { get; set; }
    }

    public class OrderDto
    {
        public int OrderId { get; set; }
        public int TableId { get; set; }
        public string TableName { get; set; } = string.Empty;
        public DateTime OrderTime { get; set; }
        public OrderStatus Status { get; set; }
        public string UserName { get; set; } = string.Empty;
        public int? CustomerId { get; set; }
        public decimal Subtotal { get; set; }
        public decimal DiscountPercent { get; set; }
        public decimal DiscountAmount { get; set; }
        public decimal ServiceChargeAmount { get; set; }
        public decimal VatAmount { get; set; }
        public decimal TotalAmount { get; set; }
        public List<OrderItemDto> OrderItems { get; set; } = new List<OrderItemDto>();
    }

    public class OrderItemCreateDto
    {
        [Required]
        public int MenuItemId { get; set; }

        [Required]
        [Range(0, int.MaxValue, ErrorMessage = "Số lượng phải lớn hơn 0")]
        public int Quantity { get; set; }

        [MaxLength(255)]
        public string? Notes { get; set; }
    }

    public class OrderCreateDto
    {
        [Required]
        public int TableId { get; set; }

        public int? CustomerId { get; set; }

        public decimal DiscountPercent { get; set; } = 0;

        public int PointsToRedeem { get; set; } = 0;

        [Required]
        [MinLength(1,ErrorMessage = "Phải có ít nhất một món trong đơn hàng.")]
        public List<OrderItemCreateDto> OrderItems { get; set; } = new List<OrderItemCreateDto>();
    }
}
