# demand-multi-executors Specification

## Purpose
TBD - created by archiving change work-wall-demand-executores. Update Purpose after archive.
## Requirements
### Requirement: Multi-Executor Demand Assignment
The system SHALL allow multiple users to be assigned as executors for a single Work-Wall demand.

#### Scenario: Assigning multiple executors during creation
- **WHEN** an authenticated user creates a new demand on the Work-Wall
- **THEN** they SHALL be able to select one or multiple users using a multi-select component.
- **THEN** the system SHALL store the selected users in an array (e.g., `executor_ids`) linked to the task.

### Requirement: Multi-Executor Notification
The system SHALL notify all assigned executors when a demand is created or its status changes.

#### Scenario: Notification on demand creation
- **WHEN** a demand is successfully created with multiple executors
- **THEN** the system SHALL trigger an in-app notification and an email to each of the assigned executors, containing a direct link to the demand details.

#### Scenario: Notification on demand completion
- **WHEN** a demand is completed by an executor (or admin) directly to `completed`
- **THEN** the system SHALL trigger an in-app notification and an email to each of the assigned executors and pay out the reward immediately without waiting for requester or admin confirmation.

### Requirement: Wallet Deposit Notice in Demand Forms
The system SHALL display a notice in the demand creation and demand edit forms informing users that the defined reward value will be deposited into each executor's wallet and will NOT be divided among the executors: "O valor definido será depositado na carteira de cada um dos executores. Este valor não é dividido entre os executores; cada um recebe o valor integral."

#### Scenario: Notice on demand creation form
- **WHEN** a user opens the demand creation form
- **THEN** the system SHALL display the wallet deposit notice near the value field, stating that the value is deposited into each executor's wallet and is not divided among the executors

#### Scenario: Notice on demand edit form
- **WHEN** a user opens an existing demand for editing
- **THEN** the system SHALL display the same wallet deposit notice near the value field

