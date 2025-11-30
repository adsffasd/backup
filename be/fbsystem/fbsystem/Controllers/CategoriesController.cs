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
    [Authorize]
    public class CategoriesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public CategoriesController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<CategoryDto>>> GetCategories()
        {
            var categories = await _context.Categories
                .Select(c => new CategoryDto
                {
                    CategoryId = c.CategoryId,
                    Name = c.Name,
                    TargetStation = c.TargetStation,
                }).ToListAsync();
            return Ok(categories);
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<CategoryDto>> CreateCategory(CategoryCreateDto categoryDto)
        {
            var newCategory = new Category
            {
                Name = categoryDto.Name,
                TargetStation = categoryDto.TargetStation,
            };
            _context.Categories.Add(newCategory);
            await _context.SaveChangesAsync();
            var resultDto = new CategoryDto
            {
                CategoryId = newCategory.CategoryId,
                Name = categoryDto.Name,
                TargetStation = categoryDto.TargetStation,
            };
            return CreatedAtAction(nameof(GetCategories), new { id = resultDto.CategoryId }, resultDto);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateCategory(int id, CategoryCreateDto categoryDto)
        {
            var category = await _context.Categories.FindAsync(id);

            if (category == null)
            {
                return NotFound();
            }
            category.Name = categoryDto.Name;
            category.TargetStation = categoryDto.TargetStation;
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteCategory(int id)
        {
            var category = await _context.Categories.FindAsync(id);
            if (category == null)
            {
                return NotFound();
            }
            var hasMenuItem = await _context.MenuItems.AnyAsync(m => m.CategoryId == id);
            if (hasMenuItem)
            {
                return BadRequest("Không thể xóa danh mục vì vẫn còn món ăn/thức uống thuộc danh mục này");
            }
            _context.Categories.Remove(category);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
