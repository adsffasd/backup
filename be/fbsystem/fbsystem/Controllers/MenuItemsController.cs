using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using OfficeOpenXml;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MenuItemsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IHubContext<NotificationHub> _hubContext;

        public MenuItemsController(ApplicationDbContext context, IHubContext<NotificationHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<MenuItemDto>>> GetMenuItems()
        {
            var menuItems = await _context.MenuItems
                .Include(m => m.Category)
                .Select(m => new MenuItemDto
                {
                    MenuItemId = m.MenuItemId,
                    Name = m.Name,
                    Price = m.Price,
                    IsAvailable = m.IsAvailable,
                    CategoryId = m.CategoryId,
                    CategoryName = m.Category!.Name,
                    StockQuantity = m.StockQuantity
                }).ToListAsync();
            return Ok(menuItems);
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<MenuItemDto>> CreateMenuItem(MenuItemCreateDto menuItemDto)
        {
            var category = await _context.Categories.FindAsync(menuItemDto.CategoryId);
            if (category == null)
            {
                return BadRequest("Danh mục không tồn tại");
            }

            var newMenuItem = new MenuItem
            {
                Name = menuItemDto.Name,
                Description = menuItemDto.Description,
                Price = menuItemDto.Price,
                StockQuantity = menuItemDto.StockQuantity,
                IsAvailable = menuItemDto.IsAvailable,
                CategoryId = menuItemDto.CategoryId,
            };
            _context.MenuItems.Add(newMenuItem);
            await _context.SaveChangesAsync();

            var resultDto = new MenuItemDto
            {
                MenuItemId = newMenuItem.MenuItemId,
                Name = menuItemDto.Name,
                Price = menuItemDto.Price,
                IsAvailable = menuItemDto.IsAvailable,
                CategoryId = menuItemDto.CategoryId,
                CategoryName = category.Name
            };

            return CreatedAtAction(nameof(GetMenuItems), new { id = resultDto.MenuItemId }, resultDto);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<MenuItemDetailDto>> GetMenuItem(int id)
        {
            var menuItem = await _context.MenuItems
                .Include(m => m.Category)
                .FirstOrDefaultAsync(m => m.MenuItemId == id);
            if(menuItem == null)
            {
                return NotFound();
            }
            var menuItemDto = new MenuItemDetailDto
            {
                MenuItemId = menuItem.MenuItemId,
                Name = menuItem.Name,
                Description = menuItem.Description,
                Price = menuItem.Price,
                StockQuantity = menuItem.StockQuantity,
                IsAvailable = menuItem.IsAvailable,
                CategoryId = menuItem.CategoryId,
                CategoryName = menuItem.Category!.Name
            };
            return Ok(menuItemDto);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateMenuItem(int id, MenuItemUpdateDto menuItemDto)
        {
            var menuItem = await _context.MenuItems.FindAsync(id);
            if(menuItem == null)
            {
                return NotFound("Không tìm thấy món ăn");
            }
            if(!await _context.Categories.AnyAsync(c => c.CategoryId == menuItemDto.CategoryId))
            {
                return BadRequest("Danh mục không tồn tại");
            }

            menuItem.Name = menuItemDto.Name;
            menuItem.Description = menuItemDto.Description;
            menuItem.Price = menuItemDto.Price;
            menuItem.StockQuantity = menuItemDto.StockQuantity;
            menuItem.IsAvailable = menuItemDto.IsAvailable;
            menuItem.CategoryId = menuItemDto.CategoryId;

            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteMenuItem(int id)
        {
            var menuItem = await _context.MenuItems.FindAsync(id);
            if (menuItem == null)
            {
                return NotFound();
            }
            var isOrder = await _context.OrderItems.AnyAsync(oi => oi.MenuItemId == id);
            if(isOrder)
            {
                return BadRequest("Không thể xóa món ăn vì đã có trong hóa đơn, cân nhắc ẩn thay vì xóa");
            }
            _context.MenuItems.Remove(menuItem);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpPatch("{id}/stock")]
        [Authorize(Roles = "Admin,Quản lý")] 
        public async Task<IActionResult> UpdateStock(int id, [FromBody] int newQuantity)
        {
            var menuItem = await _context.MenuItems.FindAsync(id);
            if (menuItem == null) return NotFound("Món ăn không tồn tại.");

            if (newQuantity < 0) return BadRequest("Số lượng không được âm.");

            // Cập nhật Database
            menuItem.StockQuantity = newQuantity;
            if (menuItem.StockQuantity > 0) menuItem.IsAvailable = true;
            
            await _context.SaveChangesAsync();

            var updateDto = new List<StockUpdateDto>
            {
                new StockUpdateDto { MenuItemId = id, StockQuantity = newQuantity }
            };

            await _hubContext.Clients.Group("POS").SendAsync("UpdateStock", updateDto);

            return NoContent();
        }

        [HttpPost("import")]
        [Authorize(Roles = "Admin,Quản lý")]
        public async Task<IActionResult> ImportMenuItems(IFormFile file)
        {
            if (file == null || file.Length <= 0) return BadRequest("Vui lòng chọn file Excel.");

            var listErrors = new List<string>();
            var successCount = 0;
            var newCategoriesCount = 0;

            try
            {
                using (var stream = new MemoryStream())
                {
                    await file.CopyToAsync(stream);
                    using (var package = new ExcelPackage(stream))
                    {
                        var worksheet = package.Workbook.Worksheets[0];
                        var rowCount = worksheet.Dimension.Rows;

                        var existingCategories = await _context.Categories.ToListAsync();

                        for (int row = 2; row <= rowCount; row++)
                        {
                            try
                            {
                                var name = worksheet.Cells[row, 1].Value?.ToString()?.Trim();       // Tên món
                                var categoryName = worksheet.Cells[row, 2].Value?.ToString()?.Trim(); // Tên danh mục
                                var priceStr = worksheet.Cells[row, 3].Value?.ToString()?.Trim();   // Giá
                                var stockStr = worksheet.Cells[row, 4].Value?.ToString()?.Trim();   // Tồn kho
                                var description = worksheet.Cells[row, 5].Value?.ToString()?.Trim(); // Mô tả
                                var stationStr = worksheet.Cells[row, 6].Value?.ToString()?.Trim();


                                if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(categoryName) || string.IsNullOrEmpty(priceStr))
                                {
                                    listErrors.Add($"Dòng {row}: Thiếu thông tin bắt buộc.");
                                    continue;
                                }
                                if (!decimal.TryParse(priceStr, out decimal price))
                                {
                                    listErrors.Add($"Dòng {row}: Giá không hợp lệ.");
                                    continue;
                                }
                                int stock = 0; int.TryParse(stockStr, out stock);

                                if (await _context.MenuItems.AnyAsync(m => m.Name == name))
                                {
                                    listErrors.Add($"Dòng {row}: Món '{name}' đã tồn tại.");
                                    continue;
                                }

                                var category = existingCategories.FirstOrDefault(c => c.Name.Equals(categoryName, StringComparison.OrdinalIgnoreCase));
                                if (category == null)
                                {
                                    var targetStation = ProcessingStation.Kitchen; // Mặc định là Bếp
                                    if (!string.IsNullOrEmpty(stationStr) && stationStr.Equals("Bar", StringComparison.OrdinalIgnoreCase))
                                    {
                                        targetStation = ProcessingStation.Bar;
                                    }

                                    category = new Category
                                    {
                                        Name = categoryName,
                                        TargetStation = targetStation
                                    };
                                    _context.Categories.Add(category);
                                    await _context.SaveChangesAsync();

                                    existingCategories.Add(category);
                                    newCategoriesCount++;
                                }

                                // 5. Tạo Món ăn
                                var newItem = new MenuItem
                                {
                                    Name = name,
                                    CategoryId = category.CategoryId,
                                    Price = price,
                                    StockQuantity = stock,
                                    Description = description,
                                    ImageUrl = "",
                                    IsAvailable = stock > 0
                                };

                                _context.MenuItems.Add(newItem);
                                successCount++;
                            }
                            catch (Exception ex)
                            {
                                listErrors.Add($"Dòng {row}: Lỗi hệ thống - {ex.Message}");
                            }
                        }
                        await _context.SaveChangesAsync();
                    }
                }

                return Ok(new
                {
                    message = $"Thành công: {successCount} món. (Đã tạo mới {newCategoriesCount} danh mục).",
                    errors = listErrors
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, "Lỗi xử lý file: " + ex.Message);
            }
        }
    }
}
