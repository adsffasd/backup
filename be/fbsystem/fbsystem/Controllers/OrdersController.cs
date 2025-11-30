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
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace fbsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class OrdersController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IHubContext<NotificationHub> _hubContext;

        private const decimal SERVICE_CHARGE_RATE = 0.05m; //5%
        private const decimal VAT_RATE = 0.08m; //8%

        public OrdersController(ApplicationDbContext context ,UserManager<ApplicationUser> userManager, IHubContext<NotificationHub> hubContext)
        {
            _context = context;
            _userManager = userManager;
            _hubContext = hubContext;
        }

        private void RecalculateOrderTotals(Order order)
        {
            order.Subtotal = order.OrderItems.Sum(oi => oi.PriceAtOrder * oi.Quantity);

            order.DiscountAmount = order.Subtotal * order.DiscountPercent;

            decimal subtotalAfterDiscount = order.Subtotal - order.DiscountAmount;

            order.ServiceChargeAmount = subtotalAfterDiscount * SERVICE_CHARGE_RATE;

            order.VatAmount = (subtotalAfterDiscount + order.ServiceChargeAmount) * VAT_RATE;

            order.TotalPrice = subtotalAfterDiscount + order.ServiceChargeAmount + order.VatAmount;
        }

        // GET: api/orders
        [HttpGet]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân,Nhân viên")]
        public async Task<ActionResult<IEnumerable<OrderDto>>> GetOrders([FromQuery] OrderStatus? status = null)
        {
            var query = _context.Orders
                        .Include(o => o.Table)
                        .Include(o => o.User)
                        .OrderByDescending(o => o.CreatedAt)
                        .AsQueryable();

            if (status.HasValue)
            {
                query = query.Where(o => o.Status == status.Value);
            }
            else
            {
                query = query.Where(o => o.Status == OrderStatus.Open);
            }

            var orders = await query.Select(o => new OrderDto
            {
                OrderId = o.OrderId,
                TableId = o.TableId,
                TableName = o.Table != null ? o.Table.Name : "N/A",
                OrderTime = o.CreatedAt,
                TotalAmount = o.TotalPrice,
                Status = o.Status,
                UserName = o.User != null ? o.User.UserName ?? "N/A" : "N/A"
            })
            .ToListAsync();

            return Ok(orders);
        }

        // GET api/orders/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<OrderDto>> GetOrderById(int id)
        {
            var order = await _context.Orders
                .Include(o => o.Table)
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.OrderId == id);

            if (order == null) return NotFound();

            return Ok(MapOrderToDto(order, order.Table?.Name, order.User?.UserName));
        }


        [HttpPost]
        [Authorize(Roles = "Nhân viên,Quản lý")]
        public async Task<ActionResult<OrderDto>> CreateOrder(OrderCreateDto orderDto)
        {
            var table = await _context.Tables.FindAsync(orderDto.TableId);
            if (table == null) return BadRequest("Bàn không tồn tại.");

            if (table.Status != TableStatus.Available && table.Status != TableStatus.Reserved)
            {
                return BadRequest($"Bàn {table.Name} đang có khách, không thể tạo đơn mới.");
            }

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = await _userManager.FindByIdAsync(userId!);
            if (user == null) return Unauthorized("Người dùng không tồn tại.");

            var orderItems = new List<OrderItem>();
            var menuItemIds = orderDto.OrderItems.Select(i => i.MenuItemId).ToList();

            var menuItemsFromDb = await _context.MenuItems
                                .Include(m => m.Category)
                                .Where(m => menuItemIds.Contains(m.MenuItemId))
                                .ToListAsync();

            foreach (var itemDto in orderDto.OrderItems)
            {
                var menuItem = menuItemsFromDb.FirstOrDefault(m => m.MenuItemId == itemDto.MenuItemId);
                if (menuItem == null || !menuItem.IsAvailable)
                {
                    return BadRequest($"Món ăn ID {itemDto.MenuItemId} không hợp lệ.");
                }
                if (menuItem.StockQuantity < itemDto.Quantity)
                {
                    return BadRequest($"Không đủ hàng cho món '{menuItem.Name}'. Chỉ còn {menuItem.StockQuantity}.");
                }
                menuItem.StockQuantity -= itemDto.Quantity;
                if (menuItem.StockQuantity == 0) menuItem.IsAvailable = false;

                orderItems.Add(new OrderItem
                {
                    MenuItemId = itemDto.MenuItemId,
                    Quantity = itemDto.Quantity,
                    PriceAtOrder = menuItem.Price,
                    ItemNotes = itemDto.Notes,
                    Status = OrderItemStatus.Pending
                });
            }

            decimal actualDiscountPercent = 0;

            if (orderDto.CustomerId.HasValue && orderDto.PointsToRedeem > 0)
            {
                var customer = await _context.Customers.FindAsync(orderDto.CustomerId.Value);
                if (customer == null)
                {
                    return BadRequest("Không tìm thấy khách hàng để trừ điểm.");
                }
                if (customer.LoyaltyPoints < orderDto.PointsToRedeem)
                {
                    return BadRequest($"Khách hàng không đủ điểm (chỉ còn {customer.LoyaltyPoints} điểm).");
                }

                customer.LoyaltyPoints -= orderDto.PointsToRedeem;

                actualDiscountPercent = (decimal)orderDto.PointsToRedeem / 10000.0m;
            }

            if (orderDto.DiscountPercent > 0.20m) orderDto.DiscountPercent = 0.20m;
            if (actualDiscountPercent > 0.20m) actualDiscountPercent = 0.20m;


            if (actualDiscountPercent > 0)
            {
                orderDto.DiscountPercent = actualDiscountPercent;
            }

            var newOrder = new Order
            {
                TableId = orderDto.TableId,
                UserId = userId!,
                CreatedAt = DateTime.UtcNow,
                Status = OrderStatus.Open,
                OrderItems = orderItems,
                CustomerId = orderDto.CustomerId,
                DiscountPercent = orderDto.DiscountPercent 
            };

            RecalculateOrderTotals(newOrder);
            table.Status = TableStatus.Occupied;
            table.ReservationName = null;        // Xóa thông tin đặt
            table.ReservationPhone = null;
            table.ReservationTime = null;
            table.GuestCount = null;

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                _context.Orders.Add(newOrder);
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (Exception)
            {
                await transaction.RollbackAsync();
                return StatusCode(500, "Đã xảy ra lỗi khi lưu đơn hàng.");
            }

            try
            {
                var kitchenItems = new List<KdsItemDto>();
                var barItems = new List<KdsItemDto>();

                foreach (var item in newOrder.OrderItems) // Dùng newOrder.OrderItems (đã có ID)
                {
                    var menuItem = menuItemsFromDb.First(m => m.MenuItemId == item.MenuItemId);

                    var kdsDto = new KdsItemDto
                    {
                        OrderItemId = item.OrderItemId, // ID thật
                        OrderId = newOrder.OrderId,
                        MenuItemName = menuItem.Name,
                        Quantity = item.Quantity,
                        Notes = item.ItemNotes,
                        TableName = table.Name,
                        OrderTime = DateTime.SpecifyKind(newOrder.CreatedAt, DateTimeKind.Utc), // Giờ UTC
                        Status = item.Status
                    };

                    if (menuItem.Category != null && menuItem.Category.TargetStation == ProcessingStation.Bar)
                        barItems.Add(kdsDto);
                    else
                        kitchenItems.Add(kdsDto); 
                }

                if (kitchenItems.Any())
                    await _hubContext.Clients.Group("Kitchen").SendAsync("ReceiveNewOrderItems", kitchenItems);

                if (barItems.Any())
                    await _hubContext.Clients.Group("Bar").SendAsync("ReceiveNewOrderItems", barItems);

                await _hubContext.Clients.Group("Cashier").SendAsync("RefreshOrders");
                await _hubContext.Clients.Group("POS").SendAsync("RefreshTables");

                var stockUpdates = menuItemsFromDb.Select(m => new StockUpdateDto
                {
                    MenuItemId = m.MenuItemId,
                    StockQuantity = m.StockQuantity
                }).ToList();

                if (stockUpdates.Any())
                {
                    await _hubContext.Clients.Group("POS").SendAsync("UpdateStock", stockUpdates);
                    Console.WriteLine($"Đã gửi UpdateStock: {stockUpdates.Count} món.");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Lỗi gửi SignalR (CreateOrder): {ex.Message}");
            }

            await _context.Entry(newOrder).Reference(o => o.Table).LoadAsync();
            await _context.Entry(newOrder).Reference(o => o.User).LoadAsync();
            await _context.Entry(newOrder).Collection(o => o.OrderItems).Query().Include(oi => oi.MenuItem).LoadAsync();

            return CreatedAtAction(nameof(GetOrderById), new { id = newOrder.OrderId }, MapOrderToDto(newOrder, table.Name, user.UserName));
        }

        [HttpPost("{id}/items")]
        [Authorize(Roles = "Nhân viên,Quản lý")]
        public async Task<IActionResult> AddItemsToOrder(int id, [FromBody] List<OrderItemCreateDto> itemsToAdd)
        {
            var order = await _context.Orders
                .Include(o => o.OrderItems)
                .Include(o => o.Table)
                .FirstOrDefaultAsync(o => o.OrderId == id);

            if (order == null) return NotFound($"Không tìm thấy Order ID {id}.");
            if (order.Status != OrderStatus.Open) return BadRequest("Không thể thêm món vào Order đã đóng.");

            var menuItemIds = itemsToAdd.Select(i => i.MenuItemId).ToList();
            var menuItemsFromDb = await _context.MenuItems
                                .Include(m => m.Category)
                                .Where(m => menuItemIds.Contains(m.MenuItemId))
                                .ToListAsync();

            var newOrderItemsForDto = new List<OrderItemDto>();
            var newItemsList = new List<OrderItem>();

            foreach (var itemDto in itemsToAdd)
            {
                var menuItem = menuItemsFromDb.FirstOrDefault(m => m.MenuItemId == itemDto.MenuItemId);
                if (menuItem == null || !menuItem.IsAvailable)
                {
                    return BadRequest($"Món ăn ID {itemDto.MenuItemId} không hợp lệ.");
                }
                if (menuItem.StockQuantity < itemDto.Quantity)
                {
                    return BadRequest($"Không đủ hàng cho món '{menuItem.Name}'. Chỉ còn {menuItem.StockQuantity}.");
                }
                menuItem.StockQuantity -= itemDto.Quantity;
                if (menuItem.StockQuantity == 0) menuItem.IsAvailable = false;

                var newOrderItem = new OrderItem
                {
                    OrderId = id,
                    MenuItemId = itemDto.MenuItemId,
                    Quantity = itemDto.Quantity,
                    PriceAtOrder = menuItem.Price,
                    ItemNotes = itemDto.Notes,
                    Status = OrderItemStatus.Pending
                };
                order.OrderItems.Add(newOrderItem);
                newItemsList.Add(newOrderItem);
            }

            RecalculateOrderTotals(order);

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (Exception)
            {
                return StatusCode(500, "Đã xảy ra lỗi khi thêm món.");
            }

            try
            {
                var kitchenItems = new List<KdsItemDto>();
                var barItems = new List<KdsItemDto>();

                foreach (var item in newItemsList) // Dùng newItemsList (đã có ID)
                {
                    var menuItem = menuItemsFromDb.First(m => m.MenuItemId == item.MenuItemId);

                    var kdsDto = new KdsItemDto
                    {
                        OrderItemId = item.OrderItemId, // ID thật
                        OrderId = order.OrderId,
                        MenuItemName = menuItem.Name,
                        Quantity = item.Quantity,
                        Notes = item.ItemNotes,
                        TableName = order.Table?.Name ?? "N/A",
                        OrderTime = DateTime.SpecifyKind(order.CreatedAt, DateTimeKind.Utc),
                        Status = item.Status
                    };

                    if (menuItem.Category != null && menuItem.Category.TargetStation == ProcessingStation.Bar)
                        barItems.Add(kdsDto);
                    else
                        kitchenItems.Add(kdsDto);
                }

                if (kitchenItems.Any())
                    await _hubContext.Clients.Group("Kitchen").SendAsync("ReceiveNewOrderItems", kitchenItems);

                if (barItems.Any())
                    await _hubContext.Clients.Group("Bar").SendAsync("ReceiveNewOrderItems", barItems);

                await _hubContext.Clients.Group("Cashier").SendAsync("RefreshOrders");

                var stockUpdates = menuItemsFromDb.Select(m => new StockUpdateDto
                {
                    MenuItemId = m.MenuItemId,
                    StockQuantity = m.StockQuantity
                }).ToList();

                if (stockUpdates.Any())
                {
                    await _hubContext.Clients.Group("POS").SendAsync("UpdateStock", stockUpdates);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Lỗi gửi SignalR (AddItems): {ex.Message}");
            }

            foreach (var item in newItemsList)
            {
                var menuItem = menuItemsFromDb.First(m => m.MenuItemId == item.MenuItemId);

                newOrderItemsForDto.Add(new OrderItemDto
                {
                    OrderItemId = item.OrderItemId,     
                    MenuItemId = item.MenuItemId,   
                    MenuItemName = menuItem.Name,        
                    Quantity = item.Quantity,        
                    PriceAtOrder = item.PriceAtOrder,   
                    Notes = item.ItemNotes          
                });
            }

            return Ok(new { message = "Thêm món thành công.", addedItems = newOrderItemsForDto });
        }

        public class UpdateOrderStatusDto
        {
            [Required]
            public OrderStatus NewStatus { get; set; }
        }

        [HttpPut("{id}/status")]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân,Bếp,Pha chế")]
        public async Task<IActionResult> UpdateOrderStatus(int id, [FromBody] UpdateOrderStatusDto statusDto)
        {
            var order = await _context.Orders.FindAsync(id);
            if (order == null)
            {
                return NotFound($"Không tìm thấy Order với ID {id}.");
            }

            order.Status = statusDto.NewStatus;

            if (statusDto.NewStatus == OrderStatus.Cancelled || statusDto.NewStatus == OrderStatus.Paid)
            {
                order.ClosedAt = DateTime.UtcNow;
                var table = await _context.Tables.FindAsync(order.TableId);
                if (table != null)
                {
                    table.Status = TableStatus.Available;
                }
            }

            await _context.SaveChangesAsync();
            return Ok($"Cập nhật trạng thái Order ID {id} thành công.");
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin,Quản lý,Thu ngân")]
        public async Task<IActionResult> CancelOrder(int id)
        {
            var order = await _context.Orders.FindAsync(id);
            if (order == null)
            {
                return NotFound($"Không tìm thấy Order với ID {id}.");
            }

            if (order.Status == OrderStatus.Paid || order.Status == OrderStatus.Cancelled)
            {
                return BadRequest("Không thể hủy Order đã thanh toán hoặc đã bị hủy.");
            }
            order.Status = OrderStatus.Cancelled;
            order.ClosedAt = DateTime.UtcNow;

            var table = await _context.Tables.FindAsync(order.TableId);
            if (table != null)
            {
                table.Status = TableStatus.Available;
            }

            await _context.SaveChangesAsync();
            return Ok($"Đã hủy Order ID {id} thành công.");
        }

        [HttpGet("open")]
        [Authorize(Roles = "Nhân viên,Quản lý")]
        public async Task<ActionResult<OrderDto>> GetOpenOrderByTable([FromQuery] int tableId)
        {
            var openOrder = await _context.Orders
                .Include(o => o.Table)
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.TableId == tableId && o.Status == OrderStatus.Open);

            if (openOrder == null)
            {
                return Ok(null);
            }

            var orderDto = new OrderDto
            {
                OrderId = openOrder.OrderId,
                TableId = openOrder.TableId,
                TableName = openOrder.Table?.Name ?? "N/A",
                OrderTime = openOrder.CreatedAt,
                TotalAmount = openOrder.TotalPrice,
                Status = openOrder.Status,
                UserName = openOrder.User?.UserName ?? "N/A",
                OrderItems = openOrder.OrderItems.Select(oi => new OrderItemDto
                {
                    OrderItemId = oi.OrderItemId,
                    MenuItemId = oi.MenuItemId,
                    MenuItemName = oi.MenuItem?.Name ?? "N/A",
                    Quantity = oi.Quantity,
                    PriceAtOrder = oi.PriceAtOrder,
                    Notes = oi.ItemNotes
                }).ToList()
            };
            return Ok(orderDto);
        }

        [HttpPatch("{id}/customer")]
        [Authorize(Roles = "Nhân viên,Quản lý,Thu ngân")] // Cho phép Thu ngân gán khách
        public async Task<IActionResult> AssignCustomerToOrder(int id, [FromBody] int? customerId) // Nhận CustomerId (có thể null)
        {
            var order = await _context.Orders.FindAsync(id);
            if (order == null)
            {
                return NotFound("Không tìm thấy Order.");
            }

            // Chỉ cho phép gán khách khi Order đang mở
            if (order.Status != OrderStatus.Open)
            {
                return BadRequest("Không thể gán khách hàng cho Order đã đóng hoặc hủy.");
            }

            // Kiểm tra xem CustomerId có tồn tại không (nếu nó không null)
            if (customerId.HasValue)
            {
                var customerExists = await _context.Customers.AnyAsync(c => c.CustomerId == customerId.Value);
                if (!customerExists)
                {
                    return NotFound($"Không tìm thấy Khách hàng với ID {customerId.Value}.");
                }
            }

            // Gán (hoặc gỡ) CustomerId
            order.CustomerId = customerId;
            await _context.SaveChangesAsync();

            return Ok("Đã cập nhật khách hàng cho Order thành công.");
        }

        private OrderDto MapOrderToDto(Order order, string? tableName, string? userName)
        {
            return new OrderDto
            {
                OrderId = order.OrderId,
                TableId = order.TableId,
                TableName = tableName ?? "N/A",
                OrderTime = DateTime.SpecifyKind(order.CreatedAt, DateTimeKind.Utc),
                Status = order.Status,
                UserName = userName ?? "N/A",
                CustomerId = order.CustomerId,

                // Các trường tính tiền mới
                Subtotal = order.Subtotal,
                DiscountPercent = order.DiscountPercent,
                DiscountAmount = order.DiscountAmount,
                ServiceChargeAmount = order.ServiceChargeAmount,
                VatAmount = order.VatAmount,
                TotalAmount = order.TotalPrice, // Gán TotalPrice (model) -> TotalAmount (DTO)

                OrderItems = order.OrderItems.Select(oi => new OrderItemDto
                {
                    OrderItemId = oi.OrderItemId,
                    MenuItemId = oi.MenuItemId,
                    MenuItemName = oi.MenuItem?.Name ?? "N/A",
                    Quantity = oi.Quantity,
                    PriceAtOrder = oi.PriceAtOrder,
                    Notes = oi.ItemNotes
                }).ToList()
            };
        }
    }
}
