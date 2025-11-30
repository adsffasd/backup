using fbsystem.Data;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,Quản lý,Thu ngân,Nhân viên")]
    public class CustomersController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public CustomersController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<CustomerDto>>> GetCustomers([FromQuery] string? search = null)
        {
            var query = _context.Customers.AsQueryable();

            if (!string.IsNullOrEmpty(search))
            {
                // Tìm kiếm theo Tên hoặc SĐT
                query = query.Where(c => c.FullName.Contains(search) || (c.PhoneNumber != null && c.PhoneNumber.Contains(search)));
            }

            var customers = await query
                .OrderBy(c => c.FullName)
                .Select(c => new CustomerDto
                {
                    CustomerId = c.CustomerId,
                    FullName = c.FullName,
                    PhoneNumber = c.PhoneNumber,
                    Email = c.Email,
                    LoyaltyPoints = c.LoyaltyPoints
                })
                .ToListAsync();

            return Ok(customers);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<CustomerDto>> GetCustomerById(int id)
        {
            var customer = await _context.Customers
                .Select(c => new CustomerDto
                {
                    CustomerId = c.CustomerId,
                    FullName = c.FullName,
                    PhoneNumber = c.PhoneNumber,
                    Email = c.Email,
                    LoyaltyPoints = c.LoyaltyPoints
                })
                .FirstOrDefaultAsync(c => c.CustomerId == id);

            if (customer == null)
            {
                return NotFound("Không tìm thấy khách hàng.");
            }
            return Ok(customer);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân")] // Ai được tạo khách hàng mới?
        public async Task<ActionResult<CustomerDto>> CreateCustomer(CustomerCreateUpdateDto customerDto)
        {
            // (Tùy chọn) Kiểm tra xem SĐT đã tồn tại chưa
            if (!string.IsNullOrEmpty(customerDto.PhoneNumber))
            {
                var existingCustomer = await _context.Customers.FirstOrDefaultAsync(c => c.PhoneNumber == customerDto.PhoneNumber);
                if (existingCustomer != null)
                {
                    return BadRequest("Số điện thoại này đã được đăng ký cho khách hàng khác.");
                }
            }

            var newCustomer = new Customer
            {
                FullName = customerDto.FullName,
                PhoneNumber = customerDto.PhoneNumber,
                Email = customerDto.Email,
                LoyaltyPoints = 0 // Khách hàng mới có 0 điểm
            };

            _context.Customers.Add(newCustomer);
            await _context.SaveChangesAsync();

            var resultDto = new CustomerDto
            {
                CustomerId = newCustomer.CustomerId,
                FullName = newCustomer.FullName,
                PhoneNumber = newCustomer.PhoneNumber,
                Email = newCustomer.Email,
                LoyaltyPoints = newCustomer.LoyaltyPoints
            };

            return CreatedAtAction(nameof(GetCustomerById), new { id = newCustomer.CustomerId }, resultDto);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân")] // Ai được sửa thông tin khách?
        public async Task<IActionResult> UpdateCustomer(int id, CustomerCreateUpdateDto customerDto)
        {
            var customer = await _context.Customers.FindAsync(id);
            if (customer == null)
            {
                return NotFound("Không tìm thấy khách hàng.");
            }

            customer.FullName = customerDto.FullName;
            customer.PhoneNumber = customerDto.PhoneNumber;
            customer.Email = customerDto.Email;
            // (Việc cập nhật điểm (Points) sẽ được làm ở API khác, ví dụ khi thanh toán)

            await _context.SaveChangesAsync();
            return NoContent(); // 204 No Content
        }
    }
}
