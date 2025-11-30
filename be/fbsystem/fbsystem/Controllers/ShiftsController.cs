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
    [Authorize(Roles = "Admin")]
    public class ShiftsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public ShiftsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<ShiftDto>>> GetShifts()
        {
            var shifts = await _context.Shifts
                .Select(s => new ShiftDto
                {
                    ShiftId = s.ShiftId,
                    Name = s.Name,
                    StartTime = s.StartTime,
                    EndTime = s.EndTime,
                }).ToListAsync();
            return Ok(shifts);
        }

        [HttpPost]
        public async Task<ActionResult<ShiftDto>> CreateShift(ShiftCreateDto shiftDto)
        {
            var newShift = new Shift
            {
                Name = shiftDto.Name,
                StartTime = shiftDto.StartTime,
                EndTime = shiftDto.EndTime,
            };

            _context.Shifts.Add(newShift);
            await _context.SaveChangesAsync();

            var resultDto = new ShiftDto
            {
                ShiftId = newShift.ShiftId,
                Name = newShift.Name,
                StartTime = newShift.StartTime,
                EndTime = newShift.EndTime,
            };
            return CreatedAtAction(nameof(GetShifts), new { id = newShift.ShiftId }, resultDto);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateShift(int id, ShiftCreateDto shiftDto)
        {
            var shift = await _context.Shifts.FindAsync(id);
            if (shift == null)
            {
                return NotFound("Không tìm thấy ca làm việc.");
            }

            shift.Name = shiftDto.Name;
            shift.StartTime = shiftDto.StartTime;
            shift.EndTime = shiftDto.EndTime;

            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteShift(int id)
        {
            var shift = await _context.Shifts.FindAsync(id);
            if (shift == null)
            {
                return NotFound("Không tìm thấy ca làm việc.");
            }

            var isInUse = await _context.WorkSessions.AnyAsync(ws => ws.ShiftId == id);
            if (isInUse)
            {
                return BadRequest("Không thể xóa ca làm việc đã được sử dụng trong lịch sử chấm công.");
            }

            _context.Shifts.Remove(shift);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }
}
