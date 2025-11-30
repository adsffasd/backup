using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fbsystem.Migrations
{
    /// <inheritdoc />
    public partial class AddReservationFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsAvailable",
                table: "Tables");

            migrationBuilder.AddColumn<int>(
                name: "GuestCount",
                table: "Tables",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReservationName",
                table: "Tables",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReservationPhone",
                table: "Tables",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReservationTime",
                table: "Tables",
                type: "datetime2",
                nullable: true);

            migrationBuilder.UpdateData(
                table: "AspNetUsers",
                keyColumn: "Id",
                keyValue: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
                columns: new[] { "ConcurrencyStamp", "PasswordHash", "SecurityStamp" },
                values: new object[] { "c8d212a7-3985-4310-9a37-0ed4eb3ba8cf", "AQAAAAIAAYagAAAAENi2xF6tINyC8O0o/DLQx9lUZWyjTAvewE8yR3SPaSbjXCl2UuvK1Wma69LkwpIwqA==", "143e2ea2-28a6-4f17-9ef1-b75e99eeca31" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GuestCount",
                table: "Tables");

            migrationBuilder.DropColumn(
                name: "ReservationName",
                table: "Tables");

            migrationBuilder.DropColumn(
                name: "ReservationPhone",
                table: "Tables");

            migrationBuilder.DropColumn(
                name: "ReservationTime",
                table: "Tables");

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
                values: new object[] { "81a85086-d1d8-4a20-a066-6b53730346ad", "AQAAAAIAAYagAAAAEGoRtny/d+bZqy3AElmibPeSFEtrjF0pGfI12sBGTY/F2qW3uAuxwVWXAP19pJqn2Q==", "58b44629-554f-44d8-8851-69d81fea1a33" });
        }
    }
}
