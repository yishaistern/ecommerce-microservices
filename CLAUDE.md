# Project Overview

Nx monorepo for event-driven e-commerce microservices using AWS EventBridge + SQS saga pattern. Runs locally with LocalStack (`scripts/init-localstack.sh`).

## Services
- `order-service` (3001) - order creation, saga coordinator
- `payment-service` (3002) - payment processing
- `product-service` (3000) - inventory management
- `notification-service` (3003) - email notifications
- `shipment-service` (3004) - fulfillment, tracking
- `shop-ui` - React frontend

## Infrastructure
- LocalStack: EventBridge, SQS, DynamoDB
- 6 SQS queues: payment, inventory, saga (payment/inventory), notification, delivery-status
- Event flow: OrderCreated → parallel payment/inventory → saga convergence → OrderConfirmed → fan-out
- shipment-service is REST-driven (no inbound queue); it still *publishes* shipment/delivery events
- Shared DTOs in `libs/shared`

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax


<!-- nx configuration end-->