using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fbsystem.Migrations
{
    /// <inheritdoc />
    public partial class AddIsAvailableToTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsAvailable",
                table: "Tables",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c33de1f8-cb25-4c2d-9a17-b6808972226c", "AQAAAAIAAYagAAAAEPRIonnxBzXVRXXVhVDuJu87hrDxoU9Ey3vuO6e5Zdh9mPwFUCFc3olZHiayNzuMMQ==", "2a8d3ab8-025b-44b1-9d31-0e46995ed68a" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsAvailable",
                table: "Tables");

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "60f4c3a0-9eb5-4249-beb3-019185ef9b38", "AQAAAAIAAYagAAAAEHIZvPCj4G5swKqqEcogQ7AcKlKWMPBzsYvPWLo93fQWfz5XqwNIroAZVlj2KF10EQ==", "7934b082-57cd-4957-8ab1-a3f5b679c30d" });
        }
    }
}
