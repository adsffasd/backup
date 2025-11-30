using fbsystem.Shared.Models;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace fbsystem.Helpers
{
    public class VatInvoiceDocument : IDocument
    {
        private readonly VATInvoice _invoice;
        private readonly Order _order;

        public VatInvoiceDocument(VATInvoice invoice, Order order)
        {
            _invoice = invoice;
            _order = order;
        }

        public DocumentMetadata GetMetadata() => DocumentMetadata.Default;

        public void Compose(IDocumentContainer container)
        {
            container
                .Page(page =>
                {
                    page.Margin(50);

                    page.Header().Row(row =>
                    {
                        row.RelativeItem().Text("HOA DON GIA TRI GIA TANG (VAT)")
                            .FontSize(20).Bold();

                        row.ConstantItem(120).Text(text =>
                        {
                            text.Span($"Số hóa đơn: {_invoice.VATInvoiceId}");
                            text.EmptyLine();
                            text.Span($"Ngày: {_invoice.CreatedAt:dd/MM/yyyy}");
                        });
                    });

                    page.Content().Column(col =>
                    {
                        col.Item().Text("Đơn vị bán hàng: CÔNG TY TNHH WindyGamingHouse").SemiBold();
                        col.Item().Text("Mã số thuế: 079203023826");
                        col.Item().Text("Địa chỉ: 2009/4 ấp 13 Hiệp Phước, TPHCM");
                        col.Spacing(20);

                        col.Item().Text($"Tên đơn vị: {_invoice.CompanyName}").Bold();
                        col.Item().Text($"Mã số thuế: {_invoice.TaxId}");
                        col.Item().Text($"Địa chỉ: {_invoice.CompanyAddress}");
                        col.Item().Text($"Email: {_invoice.CustomerEmail}");
                        col.Spacing(20);

                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(columns =>
                            {
                                columns.RelativeColumn(3); // Tên Món
                                columns.ConstantColumn(40); // SL
                                columns.RelativeColumn(1); // Đơn Giá
                                columns.RelativeColumn(1); // Thành Tiền
                            });

                            table.Header(header =>
                            {
                                header.Cell().Border(1).Background(Colors.Grey.Lighten3).Padding(5).AlignCenter().Text("Tên Món Ăn");
                                header.Cell().Border(1).Background(Colors.Grey.Lighten3).Padding(5).AlignCenter().Text("SL");
                                header.Cell().Border(1).Background(Colors.Grey.Lighten3).Padding(5).AlignRight().Text("Đơn Giá");
                                header.Cell().Border(1).Background(Colors.Grey.Lighten3).Padding(5).AlignRight().Text("Thành Tiền");
                            });

                            foreach (var item in _order.OrderItems)
                            {
                                table.Cell().Border(1).Padding(5).Text(item.MenuItem?.Name ?? "N/A");
                                table.Cell().Border(1).Padding(5).AlignCenter().Text(item.Quantity.ToString());
                                table.Cell().Border(1).Padding(5).AlignRight().Text($"{item.PriceAtOrder:N0}");
                                table.Cell().Border(1).Padding(5).AlignRight().Text($"{(item.PriceAtOrder * item.Quantity):N0}");
                            }

                            table.Cell().ColumnSpan(3).Border(1).Padding(5).AlignRight().Text("Tổng Cộng").Bold();
                            table.Cell().Border(1).Padding(5).AlignRight().Text($"{_order.TotalPrice:N0}").Bold();
                        });
                    });

                    page.Footer().AlignCenter().Text(text =>
                    {
                        text.Span("Cám ơn quý khách! Hẹn gặp lại!");
                    });
                });
        }
    }
}