# Harbans Singh Grewal

**Technical Lead | Solutions Architect | Applied AI**

Target role · Senior Forward Deployed Engineer · Enterprise AI and integration

Based in Oslo, Norway. Available for short client visits and business trips. No relocation.
[harbans_grewal@hotmail.com](mailto:harbans_grewal@hotmail.com) · [LinkedIn](https://www.linkedin.com/in/harbans-singh-grewal-19081991/) · [Portfolio](https://simplyharbans.github.io/) · [AI case study](https://simplyharbans.github.io/ai-engineering/) · [Studio](https://simplyharbans.github.io/workspace/#/demo) · [Logistics](https://simplyharbans.github.io/port-call/) · [Banking](https://simplyharbans.github.io/banking/)

## Profile

I work directly with customers to define what a product must do, lead the engineering team and take responsibility for production releases and recovery. My 12+ years in enterprise software span logistics, aviation, insurance and banking.

I designed and built **[Software Delivery Intelligence](../ai-engineering/)** to coordinate investigation, implementation and independent review by AI agents. I used the workflow from pull request through test deployment and checked the running version against the approved build.

**Architecture and leadership** · Enterprise and solution architecture, cloud-native platforms, modular monoliths, microservices, distributed teams, mentoring and release management.
**Applied AI** · Multi-agent orchestration, Model Context Protocol (MCP), code retrieval, model evaluation, Spring AI and runtime verification.
**Full-stack engineering** · Core Java 8 to 21, Java EE, Kotlin, Spring Boot 3, Spring Cloud Gateway, Spring Security, Hibernate, JDBC, web services, Python, TypeScript, JavaScript, Angular, React, Redux, JSP, SQL, MongoDB and event-driven systems.
**Platforms and DevSecOps** · Azure, AWS, Docker, Kubernetes, Terraform, Kafka, Maven, Jenkins, Bitbucket, Azure DevOps, GitHub Actions, Playwright and OpenTelemetry. [Explore the stack by project](../#stack).

### Cognizant Norge | 2021–Present

My formal title is Senior Software Engineer. My client roles include Technical Lead, Solutions Architect, Lead Java Architect and Backend Java Lead. I also contribute to client proposals and interview engineers.

## Key projects

### [Wallenius Wilhelmsen](../work/wallenius-wilhelmsen/) — Equipment Management System (EMS)

**Technical Lead & Solutions Architect · Product Owner and Scrum Master responsibilities**

I lead delivery of software that helps planners decide when they can promise equipment to a customer. I caught missing records between services before a customer raised a ticket. In a separate investigation, I traced an inflated planning total to double counting and led the correction.

Java 17 · Spring Boot 3 · Angular 17 · Azure Container Apps · Azure SQL · Key Vault · Azure DevOps

#### Customer discovery and production delivery

- **Forecasting and bookings.** I use workbooks and demonstrations to agree with business owners when equipment counts as available and what turns a customer enquiry into a confirmed booking.
- **Product leadership.** I turn decisions into a shared data contract and acceptance criteria with engineering and quality assurance (QA). I prioritise the backlog, manage dependencies and lead planning, refinement, reviews and retrospectives.
- **Architecture and releases.** I lead Java, Angular and Azure design and security analysis. I set standards for code review, build validation and promoting the approved build between environments.
- **Recovery.** I own hotfix releases and recovery decisions. I define when we can switch data sources and check what happens to newly written data if we restore an earlier version.

#### Software Delivery Intelligence in practice

- **Agent design.** I built a coordinator that assigns work to separate builder and reviewer agents. A code graph, recorded decisions and task checkpoints help each agent pick up a change across sessions.
- **Enterprise integration.** I connected repositories, Azure DevOps work items, pipelines, database checks and browser tests through structured tools and MCP.
- **Release checks.** I tied human approval to a specific build. The system replays the proposed change against the original source and checks file hashes. QA owns test sign-off. My team retains release authority.
- **Proactive integration checks.** I caught missing records before a customer reported the problem. I traced the failure across services, identified the correction and checked that new records arrived after the team released the fix.
- **Reliable planning figures.** I led a correction to a report that counted records more than once. I checked the underlying data and verified the new total on the live planning screen.
- **Database consistency.** I led the investigation into a schedule update that left an old value in place. Sending the pending Java update to SQL Server before the next operation corrected the result. I verified it with a repeatable test and direct database checks.

[Investigate a fictional integration failure](../ai-engineering/#integration) · [Trace double counting in a sample report](../ai-engineering/?delivery=missing&replays=2#room-hours) · [Follow the delivery workflow](../ai-engineering/#lifecycle) · [Explore a fictional Java and SQL example](../ai-engineering/#delivery-case)

### [Widerøe / Norwegian](../work/wideroe-norwegian/)

**Lead Java Architect · Customer identity and airline platforms**

With Norwegian’s team, I migrated Widerøe users to Norwegian’s sign-in platform using SAP Customer Data Cloud. I led the modernisation of booking, profile and payment services.

- **Platform architecture.** Led upgrades from Java 8 to 21 and Spring Boot 2 to 3 across the airline middleware. Reorganised Maven modules, migrated to Jakarta EE and moved routes from Zuul to Spring Cloud Gateway with WebFlux.
- **Cloud and security.** Led the move from MySQL on EC2 to Aurora Serverless v2, introduced Terraform and replaced static AWS credentials with IAM roles.
- **Release engineering.** Designed reusable Jenkins pipelines with CodeDeploy, SonarQube and Flyway. Used Playwright to test customer journeys.
- **Monitoring and performance.** Migrated ELK 7 to Elastic 8 and linked OpenTelemetry traces to logs so engineers could follow a test request across services. Tuned database connection pools, build times and service startup.
- **Team leadership.** Set review standards, wrote release instructions and mentored developers, QA and DevOps engineers. My hands-on work included Kotlin tooling and performance tuning.

### [Storebrand / SPP Technology](../work/storebrand-spp/)

**Backend Java Lead · Azure integration and platform engineering**

- **Data migration.** Designed and led the migration of an insurance data integration from IBM Integration Bus and MQ to Azure Data Factory, covering ingestion, transformation and production testing.
- **Messaging.** Built a separate Java service to relay messages from IBM MQ to Azure Service Bus. Created its GitHub Actions deployment pipeline, wrote Java libraries for Key Vault and automated certificate management.
- **Developer tools.** Wrote a Python tool to migrate Maven packages to GitHub Packages in dependency order, upload independent packages in parallel and retry failed uploads. Created shared GitHub Actions workflows for builds and deployment. [Try a fictional package migration](../work/storebrand-spp/#migration-plan).

### [JPMorgan Chase](../work/jpmorgan-chase/)

**Senior Full-Stack Engineer · Account management and reference data**

- **New-product onboarding fell from three months to two weeks.** Refactored settlement instruction services so teams could configure product differences in the database.
- **Processing 10,000 records took two hours instead of eight.** Reorganised a separate Java service around an event store and parallel processing.
- **Deployment time fell from 45 to 10 minutes.** Secured architecture, operations and finance approval for an infrastructure upgrade and coordinated the migration across six teams.
- **Account services.** Extracted collateral account opening and maintenance from a monolith into microservices and helped release them in phases.
- **Delivery leadership.** Shaped requirements with end users and product owners, served as Scrum Master, mentored engineers and supported production releases and critical incidents.

### [Earlier client work](../work/products-and-earlier-work/)

**SAS Cargo** · Worked directly with the client to build Angular and Spring workflows for planning, bookings and rate quotes.
**TUI UK** · Built Java and Spring services for holiday bookings across multiple websites.
**Cisco devices** · Worked on software for device tracking and management.

### [Freelance products](../work/freelance-products/)

**Characterdaily, USA** · Delivered lesson scheduling and notifications for educators using React, Redux, Spring Boot, MongoDB, Redis and AWS EKS.
**Vowels Technology & Services** · Built inventory, order and payment management with React, Spring Boot, PostgreSQL, Elastic Beanstalk and PayPal.

## Independent engineering

These public projects use fictional data.

- **[Timbre Studio](../timbre/).** Built an authenticated Java 21 booking service with Spring Security, Spring AI, local inference and a second review pass. On [16 examples used for tuning](../studio-ai/), revising the reviewer prompt improved correct drafts from 4/8 to 6/8. Both working runs withheld all 8 unsuitable requests. Two Norwegian requests still needed manual entry.
- **[Integration and reporting checks](../ai-engineering/#integration).** Built a simulator that distinguishes a lost booking from late delivery and incomplete data. Cross-checked the browser report with [an independent SQLite query](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/ai-engineering/report.sql).
- **[Delivery decision simulator](../ai-engineering/#walkthrough).** Modelled how conflicting rules, late events and an incorrect forecast affect a release decision. [Review the code](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/main/ai-engineering) and [tests](https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/decision.test.mjs).
- **[Cargo Planner](../port-call/) and [AI experiments](../lab/).** Built a cargo optimiser that shows which shipments a priority change displaces. Checked its plans against all 729 possible assignments per scenario. Tested answer reuse, document retrieval and model judgments against explicit rules.
- **[Clearing Desk](../banking/).** Built a banking reconciliation app that catches offsetting errors even when statement and ledger totals match. An independent Python checker verifies the downloaded decision against individual entries.

## Employment history

- **Cognizant Norge** · Senior Software Engineer, January 2021 to present. Technical leadership and solution architecture for clients in shipping, aviation and insurance.
- **Techframe Systems** · Freelance IT Projects Consultant, March 2019 to February 2021.
- **JPMorgan Chase** · Senior Software Engineer, August 2017 to January 2019.
- **Wipro Digital Operations and Platforms** · Software Engineer, February 2014 to July 2017.

## Certification, education and languages

**ChatGPT Solutions Practitioner** · OpenAI · October 2026–October 2027
**B.E., Computer Science and Engineering** · Visvesvaraya Technological University · 2013
**Languages** · Professional English · Norwegian A2, improving
