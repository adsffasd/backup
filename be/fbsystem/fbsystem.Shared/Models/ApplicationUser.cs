using Microsoft.AspNetCore.Identity;

namespace fbsystem.Shared.Models
{
    // Add profile data for application users by adding properties to the ApplicationUser class
    public class ApplicationUser : IdentityUser
    {
        public string FullName { get; set; } = string.Empty;
        public bool IsActive { get; set; } = true;
        public virtual ICollection<WorkSession> WorkSessions { get; set; } = new List<WorkSession>();
        public virtual ICollection<Order> Orders { get; set; } = new List<Order>();
    }

}
