# EventHub — Database Design (`docs/DATABASE.md`)

## Entity-Relationship Diagram (MongoDB Collections)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "has refresh sessions"
    USERS ||--o{ EVENTS : "organizes"
    USERS ||--o{ RESERVATIONS : "books"
    USERS ||--o{ TICKETS : "owns"
    USERS ||--o{ REVIEWS : "writes"
    CATEGORIES ||--o{ EVENTS : "classifies"
    EVENTS ||--o{ RESERVATIONS : "receives"
    EVENTS ||--o{ TICKETS : "issues"
    EVENTS ||--o{ REVIEWS : "has"
    EVENTS ||--o{ REPORTLOGS : "audited by"
    RESERVATIONS ||--|| TICKETS : "generates"

    USERS {
        ObjectId _id
        string name
        string email UK
        string passwordHash
        string googleId UK
        string role "administrator | organizer | attendee"
        boolean emailVerified
        boolean isActive
    }
    SESSIONS {
        ObjectId _id
        ObjectId user FK
        string refreshTokenHash
        date expiresAt "TTL index"
        date revokedAt
    }
    CATEGORIES {
        ObjectId _id
        string name UK
        string slug UK
        boolean isActive
    }
    EVENTS {
        ObjectId _id
        string title
        ObjectId category FK
        ObjectId organizer FK
        string imageKey "S3 key"
        string location
        date startDate
        number maxCapacity
        number availableSpots
        number price
        string status "draft | published | cancelled | completed"
        number averageRating
        number ratingsCount
    }
    RESERVATIONS {
        ObjectId _id
        ObjectId event FK
        ObjectId attendee FK
        number quantity
        number totalAmount
        string status "confirmed | cancelled"
        date reminderSentAt
    }
    TICKETS {
        ObjectId _id
        string ticketCode UK
        ObjectId reservation FK
        ObjectId event FK
        ObjectId attendee FK
        string qrDataUrl
        string status "valid | used | cancelled"
        boolean isUsed
        date usedAt
    }
    REVIEWS {
        ObjectId _id
        ObjectId event FK
        ObjectId author FK
        number rating "1..5"
        string comment
        boolean isModerated
    }
    REPORTLOGS {
        ObjectId _id
        string reportId UK
        ObjectId event FK
        ObjectId organizer FK
        string type "on-demand | scheduled"
        string format "pdf | csv | json"
        string s3Key
    }
```

## Key Indexes & Consistency Guarantees
- **`users`**: unique `email`, partial unique `googleId` (only applies to Google accounts), indexed `role` and `isActive`.
- **`sessions`**: TTL index `{ expiresAt: 1 }` (`expireAfterSeconds: 0`) so expired sessions auto-purge.
- **`events`**: text index on `(title, description, location)` + compound index `(status, startDate, category)`.
- **`reservations`**: unique partial index `{ event: 1, attendee: 1 }` where `status: 'confirmed'` prevents duplicate active bookings by the same user while still allowing re-booking after a cancellation.
- **`tickets`**: unique `ticketCode`; atomic `findOneAndUpdate({ ticketCode, status: 'valid', isUsed: false }, ...)` prevents QR replay.
- **`reviews`**: unique `{ event: 1, author: 1 }` ensures one review per attendee per event; `averageRating` and `ratingsCount` are recomputed via MongoDB aggregation pipeline excluding moderated comments.
