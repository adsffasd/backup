using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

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
    }
}
