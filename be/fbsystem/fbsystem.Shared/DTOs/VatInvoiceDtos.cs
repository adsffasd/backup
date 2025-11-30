using fbsystem.Shared.Models;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace fbsystem.Shared.DTOs
{
    public class VatInvoiceCreateDto
    {
        [Required]
        public int OrderId { get; set; } 

        [Required]
        public string CompanyName { get; set; } = string.Empty;

        [Required]
        public string TaxId { get; set; } = string.Empty; // Mã số thuế

        [Required]
        public string CompanyAddress { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        public string CustomerEmail { get; set; } = string.Empty; // Email để nhận HĐ
    }

    public class VatInvoiceDto
    {
        public int VatInvoiceId { get; set; }
        public string CompanyName { get; set; } = string.Empty;
        public string TaxId { get; set; } = string.Empty;
        public string CompanyAddress { get; set; } = string.Empty;
        public string CustomerEmail { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public InvoiceStatus Status { get; set; }
        public int OrderId { get; set; }

        // Dữ liệu lồng nhau mà chúng ta cần hiển thị
        public OrderDto? Order { get; set; }
    }
}
