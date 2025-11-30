using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public class WorkSession
    {
        [Key]
        public int WorkSessionId { get; set; }

        [Required]
        public DateTime ClockInTime { get; set; }

        public DateTime? ClockOutTime { get; set; }

        // Foreign Keys
        public string UserId { get; set; } = string.Empty;
        public int ShiftId { get; set; }

        // Navigation properties
        public virtual ApplicationUser? User { get; set; }
        public virtual Shift? Shift { get; set; }
    }
}
