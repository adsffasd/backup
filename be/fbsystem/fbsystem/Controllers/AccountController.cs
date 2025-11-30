using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using fbsystem.Data;
using Microsoft.EntityFrameworkCore;
using System.Data;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AccountController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly IConfiguration _configuration;
        private readonly ApplicationDbContext _context;

        public AccountController(
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            IConfiguration configuration,
            ApplicationDbContext context)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _configuration = configuration;
            _context = context;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest loginRequest)
        {
            var user = await _userManager.FindByNameAsync(loginRequest.Username);
            if (user != null && await _userManager.CheckPasswordAsync(user, loginRequest.Password))
            {
                if (!user.IsActive)
                {
                    return Unauthorized("Tài khoản này đã bị vô hiệu hóa.");
                }

                var userRoles = await _userManager.GetRolesAsync(user);

                if (!userRoles.Contains("Admin"))
                {
                    var utcNow = DateTime.UtcNow;
                    TimeZoneInfo vietnamTimeZone;
                    try
                    {
                        vietnamTimeZone = TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
                    }
                    catch (TimeZoneNotFoundException)
                    {
                        // Fallback cho Linux/Mac
                        vietnamTimeZone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
                    }
                    var vietnamTimeNow = TimeZoneInfo.ConvertTimeFromUtc(utcNow, vietnamTimeZone);
                    var currentTime = TimeOnly.FromDateTime(vietnamTimeNow);

                    // Tìm ca làm việc hiện tại
                    // Logic này xử lý cả ca ban ngày (StartTime < EndTime) và ca qua đêm (StartTime > EndTime)
                    var allShifts = await _context.Shifts.ToListAsync();
                    var currentShift = allShifts.FirstOrDefault(s =>
                        (s.StartTime <= s.EndTime && currentTime >= s.StartTime && currentTime < s.EndTime) ||
                        (s.StartTime > s.EndTime && (currentTime >= s.StartTime || currentTime < s.EndTime))
                    );

                    if (currentShift != null)
                    {
                        var openSessions = await _context.WorkSessions
                            .Where(ws => ws.UserId == user.Id && ws.ClockOutTime == null)
                            .ToListAsync();

                        foreach (var session in openSessions)
                        {
                            session.ClockOutTime = utcNow; // Đóng bằng giờ UTC
                        }

                        // Tạo WorkSession mới
                        var newWorkSession = new WorkSession
                        {
                            UserId = user.Id,
                            ShiftId = currentShift.ShiftId,
                            ClockInTime = utcNow // Luôn lưu giờ UTC vào database
                        };
                        _context.WorkSessions.Add(newWorkSession);
                        await _context.SaveChangesAsync();
                    }
                    else
                    {
                        
                    }
                }


                var authClaims = new List<Claim>
                {
                    new Claim(ClaimTypes.Name, user.UserName!),
                    new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                    new Claim(ClaimTypes.NameIdentifier, user.Id),
                };

                foreach (var userRole in userRoles)
                {
                    authClaims.Add(new Claim(ClaimTypes.Role, userRole));
                }

                var authSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));

                var token = new JwtSecurityToken(
                    issuer: _configuration["Jwt:Issuer"],
                    audience: _configuration["Jwt:Audience"],
                    expires: DateTime.UtcNow.AddHours(3),
                    claims: authClaims,
                    signingCredentials: new SigningCredentials(authSigningKey, SecurityAlgorithms.HmacSha256)
                    );

                return Ok(new
                {
                    token = new JwtSecurityTokenHandler().WriteToken(token),
                    expiration = token.ValidTo
                });
            }
            return Unauthorized("Tên đăng nhập hoặc mật khẩu không chính xác.");
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest registerRequest)
        {
            var userExists = await _userManager.FindByNameAsync(registerRequest.Username);
            if (userExists != null)
                return StatusCode(StatusCodes.Status500InternalServerError, "User already exists!");

            ApplicationUser user = new()
            {
                Email = registerRequest.Email,
                SecurityStamp = Guid.NewGuid().ToString(),
                UserName = registerRequest.Username,
                FullName = registerRequest.FullName
            };

            var result = await _userManager.CreateAsync(user, registerRequest.Password);
            if (!result.Succeeded)
                return StatusCode(StatusCodes.Status500InternalServerError, "User creation failed! Please check user details and try again.");

            if (!await _roleManager.RoleExistsAsync(registerRequest.Role))
                await _roleManager.CreateAsync(new IdentityRole(registerRequest.Role));

            if (await _roleManager.RoleExistsAsync(registerRequest.Role))
                await _userManager.AddToRoleAsync(user, registerRequest.Role);

            return Ok("User created successfully!");
        }

        [HttpPost("clock-out")]
        [Authorize] 
        public async Task<IActionResult> ClockOut()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
            {
                return Unauthorized("Không thể xác định người dùng.");
            }

            var openSession = await _context.WorkSessions
                .Where(ws => ws.UserId == userId && ws.ClockOutTime == null)
                .OrderByDescending(ws => ws.ClockInTime) 
                .FirstOrDefaultAsync();

            if (openSession != null)
            {
                openSession.ClockOutTime = DateTime.UtcNow;
                await _context.SaveChangesAsync();
                return Ok("Đã chấm công ra ca thành công.");
            }
            return Ok("Không tìm thấy phiên làm việc nào đang mở để đóng.");
        }
    }
}
