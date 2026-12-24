# Harbans Singh Grewal

**Technical Lead | Solutions Architect | Applied AI**

Target role · Senior Forward Deployed Engineer · Enterprise AI and integration

Based in Oslo, Norway. Available for EU/UK client visits and business trips. No relocation.
[harbans_grewal@hotmail.com](mailto:harbans_grewal@hotmail.com) · [LinkedIn](https://www.linkedin.com/in/harbans-singh-grewal-19081991/) · [Portfolio](https://simplyharbans.github.io/) · [AI case study](https://simplyharbans.github.io/ai-engineering/) · [Studio](https://simplyharbans.github.io/workspace/#/demo) · [Logistics](https://simplyharbans.github.io/port-call/) · [Banking](https://simplyharbans.github.io/banking/)

## Profile

I work directly with customers to define what a product must do, lead the engineering team and take responsibility for production releases and recovery. My 12+ years in enterprise software span logistics, aviation, insurance and banking.

I architected and built **[Software Delivery Intelligence](../ai-engineering/)**. It keeps project knowledge across sessions, coordinates AI agents working in parallel and ties each release decision to the reviewed build and its recovery plan.

**Architecture and leadership** · Enterprise and solution architecture, cloud-native platforms, modular monoliths, microservices, distributed teams, mentoring and release management.
**Applied AI** · Multi-agent orchestration, Model Context Protocol (MCP), code retrieval, model evaluation, Spring AI and runtime verification.
**Full-stack engineering** · Core Java 8 to 21, Java EE, Kotlin, Spring Boot 3, Spring Cloud Gateway, Spring Security, Hibernate, JDBC, web services, Python, TypeScript, JavaScript, Angular, React, Redux, JSP, SQL, MongoDB and event-driven systems.
**Platforms and DevSecOps** · Azure, AWS, Docker, Kubernetes, Terraform, Kafka, Maven, Jenkins, Bitbucket, Azure DevOps, GitHub Actions, Playwright and OpenTelemetry. [Explore the stack by project](../#stack).

### Cognizant Norge | 2021 to present

My formal title is Senior Software Engineer. My client roles include Technical Lead, Solutions Architect, Lead Java Architect and Backend Java Lead. I also contribute to client proposals and interview engineers.

## Highlighted projects

### [Wallenius Wilhelmsen](../work/wallenius-wilhelmsen/) · Equipment Management System (EMS)

**Technical Lead & Solutions Architect · Product Owner and Scrum Master responsibilities**

I work directly with planners to decide when they can promise equipment at a port. I lead architecture, engineering, QA coordination and production recovery for the platform.

Java 17 · Spring Boot 3 · Angular 17 · Azure Container Apps · Azure SQL · Key Vault · Azure DevOps

#### From customer decisions to production

- **Forecasting.** I turned planning workbooks into a shared data contract and acceptance tests. We cut a regional forecast request from roughly two minutes to 2.9 seconds on Test data. All 69,888 weekly values matched the baseline. Two new totals matched independent SQL checks.
- **Integration.** Software Delivery Intelligence examined 13 integration paths and exposed rejected bookings, incomplete schedules and missed tracking updates. I led resolution with partner teams and verified new bookings against the right voyages.
- **Releases and recovery.** I led numerous critical production hotfixes, coordinating with system owners across regions. When a rollback risked losing a voyage link at a shared port call, I chose a forward fix. I authorised the application and database changes separately and verified that new schedule updates preserved both voyages. In another release, I confirmed that planners’ inventory counts no longer included duplicates.
- **Technical leadership.** I defined the delivery standard for protected pull requests, independent review, build validation and promotion of the same image across environments. I manage dependencies in Azure DevOps and lead refinement, sprint planning, demonstrations and retrospectives.
- **Security and resilience.** I assessed application and Azure security across services and documented recovery time and data loss risks for disaster recovery planning.

#### Software Delivery Intelligence in practice

- **Architecture.** I connected work items, repositories, pipelines, database and browser checks through structured tools and MCP. A code graph helps agents trace impact. A separate reviewer tests assumptions against the customer’s rule.
- **Independent challenge.** An [independent AI reviewer](../ai-engineering/#independent-review) caught two defects after 4,857 checks passed. My delivery system could accept a response from an earlier browser page or a retry after its deadline. I held the release until fresh reviewers verified both fixes.
- **Improving the review.** After two queries failed inside the application, we added a detector for changed queries. It flagged both on replay. Reviews now surface the scope tested through the application and any remaining risk.
- **Delivery.** The agents traced a stale schedule to the order of Java and SQL operations and implemented the fix. I reviewed the failing and passing regression tests, checked the stored records and submitted the change. The team merged it and QA confirmed the fix.

[Review a shared stop](../ai-engineering/#route-review) · [Investigate a missing booking](../ai-engineering/#integration) · [Follow the delivery workflow](../ai-engineering/#lifecycle) · [Try the Java and SQL example](../ai-engineering/#delivery-case)

### [Widerøe / Norwegian](../work/wideroe-norwegian/)

**Lead Java Architect · Customer identity and airline platforms**

With Norwegian’s team, I migrated Widerøe users to Norwegian’s sign-in platform using SAP Customer Data Cloud. I led the modernisation of booking, profile and payment services to meet Norwegian’s infrastructure and compliance standards.

- **Platform architecture.** Led upgrades from Java 8 to 21 and Spring Boot 2 to 3 across the airline middleware. Reorganised Maven modules, migrated to Jakarta EE and moved routes from Zuul to Spring Cloud Gateway with WebFlux.
- **Cloud and security.** Led the move from MySQL on EC2 to Aurora Serverless v2, introduced Terraform and replaced static AWS credentials with IAM roles.
- **Release engineering.** Designed reusable Jenkins pipelines with CodeDeploy, SonarQube and Flyway. Used Playwright to test customer journeys.
- **Monitoring and performance.** Migrated ELK 7 to Elastic 8 and linked OpenTelemetry traces to logs so engineers could follow a test request across services. I used database waits and query plans to isolate a slow lookup. An index removed the need for a read replica. I also tuned connection pools, build times and service startup.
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
- **Deployment time fell from 45 to 10 minutes.** Secured architecture, operations and finance approval for an infrastructure upgrade and coordinated the migration across six teams with more than 300 developers.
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

## Certification, education and languages

**ChatGPT Solutions Practitioner** · OpenAI · October 2026 to October 2027
**B.E., Computer Science and Engineering** · Visvesvaraya Technological University · 2013
**Languages** · Professional English · Norwegian A2, improving
