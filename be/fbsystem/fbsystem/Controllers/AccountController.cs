using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OfficeOpenXml;
using System.Data;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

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
        private readonly IHubContext<NotificationHub> _hubContext;

        public AccountController(
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            IConfiguration configuration,
            ApplicationDbContext context,
            IHubContext<NotificationHub> hubContext)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _configuration = configuration;
            _context = context;
            _hubContext = hubContext;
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

        [HttpPost("import")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> ImportEmployees(IFormFile file)
        {
            if (file == null || file.Length <= 0) return BadRequest("Vui lòng chọn file Excel.");

            var listErrors = new List<string>();
            var successCount = 0;

            try
            {
                using (var stream = new MemoryStream())
                {
                    await file.CopyToAsync(stream);
                    using (var package = new ExcelPackage(stream))
                    {
                        var worksheet = package.Workbook.Worksheets[0];
                        var rowCount = worksheet.Dimension.Rows;

                        for (int row = 2; row <= rowCount; row++)
                        {
                            try
                            {
                                var username = worksheet.Cells[row, 1].Value?.ToString()?.Trim();
                                var fullName = worksheet.Cells[row, 2].Value?.ToString()?.Trim();
                                var email = worksheet.Cells[row, 3].Value?.ToString()?.Trim();
                                var phoneNumber = worksheet.Cells[row, 4].Value?.ToString()?.Trim();
                                var roleName = worksheet.Cells[row, 5].Value?.ToString()?.Trim(); 
                                var password = worksheet.Cells[row, 6].Value?.ToString()?.Trim() ?? "Password@123"; 

                                if (string.IsNullOrEmpty(username) || string.IsNullOrEmpty(password))
                                {
                                    listErrors.Add($"Dòng {row}: Thiếu Username hoặc Password.");
                                    continue;
                                }

                                if (await _userManager.FindByNameAsync(username) != null)
                                {
                                    listErrors.Add($"Dòng {row}: Username '{username}' đã tồn tại.");
                                    continue;
                                }
                                if (!string.IsNullOrEmpty(email) && await _userManager.FindByEmailAsync(email) != null)
                                {
                                    listErrors.Add($"Dòng {row}: Email '{email}' đã tồn tại.");
                                    continue;
                                }

                                var user = new ApplicationUser
                                {
                                    UserName = username,
                                    FullName = !string.IsNullOrEmpty(fullName) ? fullName : username,
                                    Email = email,
                                    PhoneNumber = phoneNumber,
                                    IsActive = true
                                };

                                var result = await _userManager.CreateAsync(user, password); // Tự động hash password

                                if (result.Succeeded)
                                {
                                    if (!string.IsNullOrEmpty(roleName) && await _roleManager.RoleExistsAsync(roleName))
                                    {
                                        await _userManager.AddToRoleAsync(user, roleName);
                                    }
                                    else
                                    {
                                        // Nếu Role bị sai chính tả hoặc để trống -> Gán mặc định là "Nhân viên"
                                        // Hoặc có thể chọn cách báo lỗi dòng này: listErrors.Add($"Dòng {row}: Role '{roleName}' không tồn tại.");
                                        await _userManager.AddToRoleAsync(user, "Nhân viên");

                                        if (!string.IsNullOrEmpty(roleName))
                                            listErrors.Add($"Dòng {row}: Tạo user thành công nhưng Role '{roleName}' không tồn tại (đã gán 'Nhân viên').");
                                    }

                                    successCount++;
                                }
                                else
                                {
                                    var errorMsg = string.Join(", ", result.Errors.Select(e => e.Description));
                                    listErrors.Add($"Dòng {row}: Lỗi tạo user '{username}' - {errorMsg}");
                                }
                            }
                            catch (Exception ex)
                            {
                                listErrors.Add($"Dòng {row}: Lỗi hệ thống - {ex.Message}");
                            }
                        }
                    }
                }

                return Ok(new
                {
                    message = $"Đã xử lý xong. Thành công: {successCount}.",
                    errors = listErrors
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Lỗi đọc file: {ex.Message}");
            }
        }

        [HttpGet("profile")]
        [Authorize] 
        public async Task<ActionResult<UserProfileDto>> GetProfile()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = await _userManager.FindByIdAsync(userId!);
            if (user == null) return NotFound();

            var roles = await _userManager.GetRolesAsync(user);

            return Ok(new UserProfileDto
            {
                Username = user.UserName,
                FullName = user.FullName,
                Email = user.Email,
                PhoneNumber = user.PhoneNumber,
                Role = roles.FirstOrDefault() ?? "N/A"
            });
        }

        [HttpPost("change-password")]
        [Authorize]
        public async Task<IActionResult> ChangePassword(ChangePasswordDto model)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = await _userManager.FindByIdAsync(userId!);
            if (user == null) return NotFound();

            var result = await _userManager.ChangePasswordAsync(user, model.CurrentPassword, model.NewPassword);
            if (!result.Succeeded)
            {
                return BadRequest(string.Join(", ", result.Errors.Select(e => e.Description)));
            }

            return Ok(new { message = "Đổi mật khẩu thành công!" });
        }

        [HttpPost("request-update-info")]
        [Authorize]
        public async Task<IActionResult> RequestUpdateInfo([FromBody] UpdateInfoRequestDto dto)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = await _userManager.FindByIdAsync(userId!);

            var notificationMsg = $"Nhân viên {user.FullName} ({user.UserName}) yêu cầu sửa: {dto.Message}";

            var notif = new SystemNotification
            {
                Message = notificationMsg,
                CreatedAt = DateTime.UtcNow,
                Type = "ProfileUpdate"
            };
            _context.SystemNotifications.Add(notif);
            await _context.SaveChangesAsync();

            // 2. BẮN SIGNALR CHO ADMIN (Kèm theo ID thông báo nếu cần, hoặc chỉ cần báo có tin mới)
            await _hubContext.Clients.Group("Admin").SendAsync("ReceiveNotification", notificationMsg);

            // Bắn thêm sự kiện để Admin reload danh sách thông báo (nếu Admin đang mở bảng thông báo)
            await _hubContext.Clients.Group("Admin").SendAsync("RefreshNotifications");

            return Ok(new { message = "Đã gửi yêu cầu." });
        }
    }
}
