
import time
import random
import json
from azure.iot.device import IoTHubDeviceClient, Message

CONNECTION_STRING = "HostName=vamsii-iot.azure-devices.net;DeviceId=oppo;SharedAccessKey=pxsKr4ATyq4t7ItDxzu0O/bjA7JPzyRorjXrHpzoygc="

client = IoTHubDeviceClient.create_from_connection_string(
    CONNECTION_STRING,
    websockets=True
)

print("Connecting to Azure IoT Hub...")

try:
    client.connect()
    print("Successfully connected to Azure IoT Hub!")

    while True:
        temperature = round(random.uniform(25, 35), 2)
        humidity = round(random.uniform(40, 70), 2)

        telemetry = {
            "temperature": temperature,
            "humidity": humidity
        }

        message = Message(json.dumps(telemetry))
        client.send_message(message)

        print("Message sent:", telemetry)

        time.sleep(5)

except KeyboardInterrupt:
    print("Stopping device...")

except Exception as e:
    print("Connection or sending error:", e)

finally:
    client.disconnect()
    print("Disconnected from Azure IoT Hub.")
