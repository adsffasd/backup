using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fbsystem.Migrations
{
    /// <inheritdoc />
    public partial class AddNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SystemNotifications",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Message = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsRead = table.Column<bool>(type: "bit", nullable: false),
                    Type = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SystemNotifications", x => x.Id);
                });

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c8a38d5c-5911-4e9d-9a3b-267fd2c98c11", "AQAAAAIAAYagAAAAEMmCIBfT85IA89GUTU0EFue+SD3Yldt3iTgLwWAJQGNL+m+W7VmHx2aRRR4zfvusQA==", "f0519ac0-03d7-4de6-bcad-dcab13f4b9f1" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SystemNotifications");

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c8d212a7-3985-4310-9a37-0ed4eb3ba8cf", "AQAAAAIAAYagAAAAENi2xF6tINyC8O0o/DLQx9lUZWyjTAvewE8yR3SPaSbjXCl2UuvK1Wma69LkwpIwqA==", "143e2ea2-28a6-4f17-9ef1-b75e99eeca31" });
        }
    }
}
