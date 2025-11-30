using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fbsystem.Migrations
{
    /// <inheritdoc />
    public partial class AddIsActiveToUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "IsActive", "PasswordHash", "SecurityStamp" },
                values: new object[] { "60f4c3a0-9eb5-4249-beb3-019185ef9b38", true, "AQAAAAIAAYagAAAAEHIZvPCj4G5swKqqEcogQ7AcKlKWMPBzsYvPWLo93fQWfz5XqwNIroAZVlj2KF10EQ==", "7934b082-57cd-4957-8ab1-a3f5b679c30d" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "AspNetUsers");

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "7093fc54-53ee-4a0e-8e67-ddfcdd9e03dc", "AQAAAAIAAYagAAAAEEVJUKTQ60bH/0ewlS4XbuNMAPP/BQ/5DIIKcrcdPF1RpN84Uo9NEzn4iCv/Ede+iA==", "5355f793-1830-4f6a-a05b-e7572dafac7a" });
        }
    }
}
