## MODIFIED Requirements

### Requirement: Multi-Executor Notification
The system SHALL notify all assigned executors when a demand is created or its status changes.

#### Scenario: Notification on demand creation
- **WHEN** a demand is successfully created with multiple executors
- **THEN** the system SHALL trigger an in-app notification and an email to each of the assigned executors, containing a direct link to the demand details.

#### Scenario: Notification on demand completion
- **WHEN** a demand is completed by an executor (or admin) directly to `completed`
- **THEN** the system SHALL trigger an in-app notification and an email to each of the assigned executors and pay out the reward immediately without waiting for requester or admin confirmation.
