using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace fbsystem.Helpers
{
    public class TimeOnlyJsonConverter : JsonConverter<TimeOnly>
    {
        private readonly string[] _formats = { "HH:mm:ss", "HH:mm" };
        public override TimeOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            var value = reader.GetString();
            if (TimeOnly.TryParseExact(value, _formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var time))
            {
                return time;
            }
            throw new JsonException($"Unable to convert \"{value}\" to TimeOnly.");
        }

        public override void Write(Utf8JsonWriter writer, TimeOnly value, JsonSerializerOptions options)
        {
            writer.WriteStringValue(value.ToString("HH:mm:ss", CultureInfo.InvariantCulture));
        }
    }
}
