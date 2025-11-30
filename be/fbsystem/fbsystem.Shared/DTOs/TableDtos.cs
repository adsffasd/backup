using fbsystem.Shared.Models;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class TableDto
    {
        public int TableId { get; set; }
        public string Name { get; set; } = string.Empty;
        public TableStatus Status { get; set; }
        public bool IsAvailable { get; set; }
        public string? ReservationName { get; set; }
        public string? ReservationPhone { get; set; }
        public DateTime? ReservationTime { get; set; }
        public int? GuestCount { get; set; }
    }

    public class TableCreateDto
    {
        [Required]
        [MaxLength(50)]
        public string Name { get; set; } = string.Empty;
    }
    public class TableReservationDto
    {
        [Required(ErrorMessage = "Vui lòng nhập tên khách hàng")]
        public string CustomerName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Vui lòng nhập số điện thoại")]
        public string PhoneNumber { get; set; } = string.Empty;

        [Required]
        public DateTime ReservationTime { get; set; }

        public int? GuestCount { get; set; }

        [EmailAddress]
        public string? Email { get; set; }
    }
}
