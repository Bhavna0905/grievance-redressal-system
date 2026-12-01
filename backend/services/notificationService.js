
const Notification = require("../models/Notification");

// Create email and in-app outbox entries
const createNotifications = async ({
    grievance,
    recipients,
    event,
    subject,
    message
}) => {
    if (!grievance || !recipients?.length) {
        return;
    }

    // Remove null and duplicate recipient IDs
    const uniqueRecipients = [
        ...new Set(
            recipients
                .filter(Boolean)
                .map(id => id.toString())
        )
    ];

    const operations = [];

    for (const recipient of uniqueRecipients) {
        for (const type of ["in-app", "email"]) {
            operations.push({
                updateOne: {
                    filter: {
                        grievance: grievance._id,
                        recipient,
                        type,
                        event,
                        subject
                    },
                    update: {
                        $setOnInsert: {
                            grievance: grievance._id,
                            trackingId: grievance.trackingId,
                            recipient,
                            type,
                            event,
                            subject,
                            message,
                            deliveryStatus: "Pending",
                            read: false
                        }
                    },
                    upsert: true
                }
            });
        }
    }

    if (operations.length) {
        await Notification.bulkWrite(operations, {
            ordered: false
        });
    }
};

module.exports = {
    createNotifications
};
