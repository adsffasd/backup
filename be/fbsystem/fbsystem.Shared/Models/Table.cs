using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public enum TableStatus
    {
        Available,
        Occupied,
        Reserved
    }
    public class Table
    {
        [Key]
        public int TableId { get; set; }

        [Required]
        [MaxLength(50)]
        public string Name { get; set; } = string.Empty;
        public TableStatus Status { get; set; } = TableStatus.Available;
        public string? ReservationName { get; set; }
        public string? ReservationPhone { get; set; }
        public DateTime? ReservationTime { get; set; }
        public int? GuestCount { get; set; }

        [NotMapped]
        public bool IsAvailable => Status == TableStatus.Available;
    }
}
