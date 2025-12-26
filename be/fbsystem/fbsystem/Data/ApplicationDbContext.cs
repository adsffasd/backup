using fbsystem.Shared.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace fbsystem.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }
        public DbSet<Category> Categories { get; set; }
        public DbSet<MenuItem> MenuItems { get; set; }
        public DbSet<Table> Tables { get; set; }
        public DbSet<Shift> Shifts { get; set; }
        public DbSet<WorkSession> WorkSessions { get; set; }
        public DbSet<Order> Orders { get; set; }
        public DbSet<OrderItem> OrderItems { get; set; }
        public DbSet<Payment> Payments { get; set; }
        public DbSet<VATInvoice> VATInvoices { get; set; }
        public DbSet<Customer> Customers { get; set; }
        public DbSet<SystemNotification> SystemNotifications { get; set; }


        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);
            // Seeding data for Roles
            var adminRoleId = "fab4fac1-c546-41de-aebc-a14da6895711";
            var quanlyRoleId = "c7b013f0-5201-4317-abd8-c211f91b7330";
            var nhanvienRoleId = "b9a8f447-3525-4b36-9b1b-ff8c471d87e1";
            var thunganRoleId = "a2f87a8b-4a55-4009-b65a-1fda4a7f8b92";
            var bepRoleId = "e1f1a1b1-1b1b-1b1b-1b1b-1b1b1b1b1b1b";
            var phacheRoleId = "f1f1a1b1-1b1b-1b1b-1b1b-1b1b1b1b1b1b";



            builder.Entity<IdentityRole>().HasData(
                new IdentityRole { Id = adminRoleId, Name = "Admin", NormalizedName = "ADMIN" },
                new IdentityRole { Id = quanlyRoleId, Name = "Quản lý", NormalizedName = "QUẢN LÝ" },
                new IdentityRole { Id = nhanvienRoleId, Name = "Nhân viên", NormalizedName = "NHÂN VIÊN" },
                new IdentityRole { Id = thunganRoleId, Name = "Thu ngân", NormalizedName = "THU NGÂN" },
                new IdentityRole { Id = bepRoleId, Name = "Bếp", NormalizedName = "BẾP" },
                new IdentityRole { Id = phacheRoleId, Name = "Pha chế", NormalizedName = "PHA CHẾ" }
            );


            var adminUserId = "a1b2c3d4-e5f6-7890-1234-567890abcdef";
            var adminUser = new ApplicationUser
            {
                Id = adminUserId,
                UserName = "admin",
                NormalizedUserName = "ADMIN",
                Email = "admin@fbservice.com",
                NormalizedEmail = "ADMIN@FBSERVICE.COM",
                EmailConfirmed = true,
                SecurityStamp = Guid.NewGuid().ToString()
            };

            var passwordHasher = new PasswordHasher<ApplicationUser>();
            adminUser.PasswordHash = passwordHasher.HashPassword(adminUser, "Password@123");

            builder.Entity<ApplicationUser>().HasData(adminUser);

            builder.Entity<IdentityUserRole<string>>().HasData(
                new IdentityUserRole<string>
                {
                    RoleId = adminRoleId,
                    UserId = adminUserId
                }
            );

            builder.Entity<Order>()
                .HasOne(o => o.User)
                .WithMany(u => u.Orders)
                .OnDelete(DeleteBehavior.Restrict);
            builder.Entity<Payment>()
                .HasOne(p => p.Cashier)
                .WithMany()
                .OnDelete(DeleteBehavior.Restrict);
            builder.Entity<WorkSession>()
                .HasOne(ws => ws.User)
                .WithMany(u => u.WorkSessions)
                .OnDelete(DeleteBehavior.Restrict);


        }
    }
}
