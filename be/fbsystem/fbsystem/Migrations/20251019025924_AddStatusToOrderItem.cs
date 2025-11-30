using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fbsystem.Migrations
{
    /// <inheritdoc />
    public partial class AddStatusToOrderItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "OrderItems",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c2851d4e-63c5-495c-ada9-5fefea140e1c", "AQAAAAIAAYagAAAAEDs4I8HKO5/QIEKTPzcB0AD2I/509xeKvNfp2LiCdRIRg6s/h7IZI3nQPod3SopwDA==", "bef5f056-d96d-4158-b139-0e34b4e8e3ae" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Status",
                table: "OrderItems");

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c33de1f8-cb25-4c2d-9a17-b6808972226c", "AQAAAAIAAYagAAAAEPRIonnxBzXVRXXVhVDuJu87hrDxoU9Ey3vuO6e5Zdh9mPwFUCFc3olZHiayNzuMMQ==", "2a8d3ab8-025b-44b1-9d31-0e46995ed68a" });
        }
    }
}
