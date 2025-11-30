using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.Models
{
    public enum InvoiceStatus
    {
        Requested,
        Sent
    }

    public class VATInvoice
    {
        [Key]
        public int VATInvoiceId { get; set; }

        [Required]
        [MaxLength(255)]
        public string CompanyName { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string TaxId { get; set; } = string.Empty;

        [Required]
        [MaxLength(500)]
        public string CompanyAddress { get; set; } = string.Empty;

        [Required]
        [MaxLength(100)]
        public string CustomerEmail { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; }

        public InvoiceStatus Status { get; set; }

        // Foreign Key
        public int OrderId { get; set; }

        // Navigation property
        public virtual Order? Order { get; set; }
    }
}
