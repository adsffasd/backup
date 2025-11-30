using fbsystem.Data;
using fbsystem.Hubs;
using fbsystem.Shared.DTOs;
using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using static Azure.Core.HttpHeader;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Bếp,Pha chế,Admin,Quản lý")]
    public class KitchenController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IHubContext<NotificationHub> _hubContext;

        public KitchenController(ApplicationDbContext context, IHubContext<NotificationHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        [HttpGet("items")]
        public async Task<ActionResult<IEnumerable<KdsItemDto>>> GetItemsForStation([FromQuery] ProcessingStation station)
        {
            var items = await _context.OrderItems
                .Include(oi => oi.Order)
                    .ThenInclude(o => o.Table) 
                .Include(oi => oi.MenuItem)
                    .ThenInclude(mi => mi.Category) 
                .Where(oi => oi.Order!.Status == OrderStatus.Open 
                            && (oi.Status == OrderItemStatus.Pending || oi.Status == OrderItemStatus.Processing) 
                            && oi.MenuItem!.Category!.TargetStation == station) 
                .OrderBy(oi => oi.Order!.CreatedAt)
                .ThenBy(oi => oi.OrderItemId)    
                .Select(oi => new KdsItemDto
                {
                    OrderItemId = oi.OrderItemId,
                    OrderId = oi.OrderId,
                    TableName = oi.Order!.Table!.Name, 
                    MenuItemName = oi.MenuItem!.Name, 
                    Quantity = oi.Quantity,
                    Notes = oi.ItemNotes,
                    OrderTime = oi.Order!.CreatedAt, 
                    Status = oi.Status
                })
                .ToListAsync();

            return Ok(items);
        }

        [HttpPut("items/{orderItemId}/status")]
        public async Task<IActionResult> UpdateOrderItemStatus(int orderItemId, [FromBody] UpdateOrderItemStatusDto statusDto)
        {
            var orderItem = await _context.OrderItems
                                    .Include(oi => oi.MenuItem)
                                        .ThenInclude(mi => mi.Category)
                                    .FirstOrDefaultAsync(oi => oi.OrderItemId == orderItemId);

            if (orderItem == null)
            {
                return NotFound($"Không tìm thấy món ăn với ID {orderItemId}.");
            }

            orderItem.Status = statusDto.NewStatus;
            await _context.SaveChangesAsync();
            try
            {
                string groupName = "Kitchen"; // Mặc định
                if (orderItem.MenuItem?.Category?.TargetStation == ProcessingStation.Bar)
                {
                    groupName = "Bar";
                }
                await _hubContext.Clients.Group(groupName).SendAsync("UpdateItemStatus", orderItemId, statusDto.NewStatus);

                // await _hubContext.Clients.Group("POS").SendAsync("UpdateItemStatus", orderItemId, statusDto.NewStatus);
            }
            catch (Exception ex)
            {
                Console.WriteLine("Lỗi SignalR KDS Update: " + ex.Message);
            }

            return Ok($"Cập nhật trạng thái món ăn ID {orderItemId} thành công thành {statusDto.NewStatus}.");
        }
    }
}
