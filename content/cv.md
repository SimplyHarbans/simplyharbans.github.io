# Harbans Singh Grewal

**Technical Lead | Solutions Architect | Applied AI**

Target role · Senior Forward Deployed Engineer · Enterprise AI and integration

Oslo, Norway · Open to on-site work and international travel
[harbans_grewal@hotmail.com](mailto:harbans_grewal@hotmail.com) · [LinkedIn](https://www.linkedin.com/in/harbans-singh-grewal-19081991/) · [Portfolio](https://simplyharbans.github.io/) · [AI case study](https://simplyharbans.github.io/ai-engineering/) · [Studio](https://simplyharbans.github.io/workspace/#/demo) · [Port Call](https://simplyharbans.github.io/port-call/)

## Profile

I architected and built **[Software Delivery Intelligence](../ai-engineering/)**, the end-to-end multi-agent system I use to deliver enterprise software at **Wallenius Wilhelmsen**. I lead solution architecture, work directly with business owners and take responsibility for delivery through production. My 12+ years in enterprise engineering span logistics, aviation, insurance and banking.

**Applied AI** · Multi-agent orchestration, Model Context Protocol (MCP), code retrieval, evaluation and runtime verification.
**Engineering** · Java 8–21, Kotlin tooling, Spring Boot, Spring Security, Python, TypeScript, Angular, React, SQL and messaging.
**Platforms** · Azure, AWS, Docker, Kubernetes, Terraform, Kafka, Jenkins, GitHub Actions and OpenTelemetry. [Explore the stack by project](../#stack).

### Cognizant Norge | 2021–Present

Senior Software Engineer. Technical Lead and Solutions Architect on EMS. I also contribute to RFPs and interview engineers.

## Key projects

### [Wallenius Wilhelmsen](../work/wallenius-wilhelmsen/) — Equipment Management System (EMS)

**Technical Lead · Solution architecture, Product Owner and Scrum Master responsibilities**

Work directly with planners, product owners, engineering and QA on equipment availability, maintenance, bookings and voyage schedules. Own solution design, sprint delivery and production release decisions.

Java 17 · Spring Boot 3 · Angular 17 · Azure Container Apps · Azure SQL · Key Vault · Azure DevOps

#### Software Delivery Intelligence · Architecture and engineering ownership

- **Product requirements through release.** I designed the multi-agent workflow and its acceptance standards. I turn business decisions into scoped tasks, direct AI-assisted implementation, review the resulting change and decide which candidate can advance.
- **Persistent project knowledge.** I designed durable task state, code-graph retrieval and session reconstruction. A coordinator delegates work to builders and independent reviewers with explicit boundaries, checkpoints and evidence requirements.
- **Enterprise integration.** I connected repositories, Azure DevOps, pipelines, database evidence and browser checks through structured tools and MCP. The system can reconstruct a staged patch against the recorded source and verify the exact files under review.
- **Release control.** I linked human approval to an identified candidate and added runtime checks to confirm what landed. I have used the workflow from pull request through deployment to the test environment. QA owns test sign-off.
- **A change the team merged.** I traced a stale voyage arrival to the ordering of an ORM write and a SQL merge. I directed the correction, reviewed the failing and passing regression and SQL Server comparison, then submitted the pull request.

[Follow the end-to-end delivery workflow](../ai-engineering/#lifecycle) · [Inspect the transaction failure](../ai-engineering/#delivery-case)

#### Customer discovery, product leadership and production decisions

- **Forecasting.** Led planners and engineers through a shared Excel data contract. Spotted a rule that could count equipment too early and took it back to business owners before implementation.
- **Booking policy.** A partner wanted bookings wherever a ship stopped. Recommended capturing interest separately from permission to load, protecting discharge-only calls.
- **Product delivery.** Turn decisions into stories and acceptance criteria. Manage backlog priorities and dependencies in Azure DevOps. Lead planning, refinement, demonstrations and retrospectives.
- **CI/CD and production.** I defined and adopted the EMS delivery standard for protected reviews, build validation, artifact promotion and release verification. I own hotfix releases and recovery decisions.
- **Architecture and recovery.** Lead Java, Angular and Azure design and security analysis. Identified a scheduled reload that could overwrite a new feed and defined the cutover condition. Chose a forward fix when a schema change made rollback unsafe.

### [Widerøe / Norwegian](../work/wideroe-norwegian/)

**Lead Java Architect · Airline platforms and modernisation**

I delivered the migration of Widerøe users to Norwegian with the Norwegian team using SAP Customer Data Cloud. I led the modernisation of booking, profile and payment services across Java middleware, AWS and CI/CD.

- **Platform architecture.** Led the Java 8 to 21 and Spring Boot 2 to 3 upgrades, multi-module refactoring and Jakarta EE migration. Migrated from Zuul to Spring Cloud Gateway and WebFlux.
- **Cloud and security.** Led the move to Aurora Serverless v2, introduced Terraform and replaced static AWS credentials with IAM roles.
- **Release engineering.** Designed reusable Jenkins pipelines with CodeDeploy, SonarQube and Flyway for application and database releases across environments.
- **Observability.** Migrated ELK 7 to Elastic 8. Connected tests to traces using OpenTelemetry and log correlation. Tuned database connection pools, build times and service startup.
- **Team leadership.** Built tooling in Kotlin. Established runbooks and review standards and mentored developers, QA and DevOps colleagues.

### [Storebrand / SPP Technology](../work/storebrand-spp/)

**Backend Java Lead · Azure integration and platform engineering**

- **Cloud migration.** Led the move from IBM Integration Bus and MQ to Azure Data Factory, including data ingestion, transformation and production testing.
- **Integration ownership.** Built the Java relay between IBM MQ and Azure Service Bus, its GitHub Actions pipeline and Key Vault integration. Automated certificate management with Java libraries.
- **Developer tools.** Built Python tooling to migrate Maven artefacts in dependency order with retries and parallel uploads. Created shared workflows for migration and deployment.

### [JPMorgan Chase](../work/jpmorgan-chase/)

**Senior Full-Stack Engineer · Account management and reference data**

- **Deployment time fell from 45 to 10 minutes.** Secured architecture, operations and finance approval for an infrastructure upgrade and coordinated migration across six teams.
- **Product onboarding fell from three months to two weeks.** Rebuilt reference-data services around reusable components and configurable parameters.
- **Processing time for 10,000 records fell from eight hours to two.** Parallelised the workload. Also extracted collateral workflows from a monolith into microservices.
- **Delivery leadership.** Shaped requirements with end users and product owners, served as Scrum Master, mentored engineers and supported production releases and critical incidents.

### [Earlier client work](../work/products-and-earlier-work/)

**SAS Cargo** · Turned logistics requirements into Angular and Spring workflows for planning, booking and rate quotes.
**TUI UK** · Built Java and Spring services for the Greenfield Holiday Platform.
**Cisco devices** · Worked on device tracking and management.

### [Freelance products](../work/freelance-products/)

**Characterdaily, USA** · Educator scheduling and notifications with React, Redux, Spring Boot, MongoDB, Redis and AWS EKS.
**Vowels Technology & Services** · Inventory, orders and payments with React, Spring Boot, PostgreSQL, Elastic Beanstalk and PayPal.

### Independent engineering

- **[Delivery decision simulator](../ai-engineering/#walkthrough).** I modelled how source authority, event order and canary results affect the same release. [Review the implementation and tests](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/main/ai-engineering).

- **[Port call](https://simplyharbans.github.io/port-call/) and [AI experiments](https://simplyharbans.github.io/lab/).** Built a cargo optimiser with permission checks and retry-safe booking. Tested answer reuse, retrieval controls and model judgments against explicit rules.
- **[Timbre Studio](https://simplyharbans.github.io/timbre/).** Built an authenticated Java 21 service with Spring Security, Spring AI, local inference, a separate reviewer pass, trace inspection and a 16-case evaluation. [Inspect the traces and run the service](../studio-ai/).

## Certification and Education

**ChatGPT Solutions Practitioner** · OpenAI · October 2026–October 2027
**B.E., Computer Science and Engineering** · Visvesvaraya Technological University · 2013
**Languages** · Professional English · Norwegian A2, improving
