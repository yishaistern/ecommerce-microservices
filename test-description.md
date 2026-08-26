# E-Commerce Microservices Design Task

**Estimated Time:** 1-3 hours

## Overview

Design a classic e-commerce store using microservices and an event-driven approach (ideally using AWS primitives) that meets the requirements below.

**Contact for Questions:**
- Moshe: moshem@chargeflow.io
- Phone/WhatsApp: 972-558812483

## Requirements

- The customer makes a request with the contents of a shopping cart (full REST design including request, response, endpoint, etc.)
- The backend calculates the total amount that needs to be charged
- The backend issues an invoice
- The backend bills the customer using pre-approved 3rd party billing partner (e.g., Stripe / PayPal / etc.)
- The backend ships the goods to the customer using a shipment service that provides a tracking number (e.g., FedEx/DHL)
- The backend sends email updates to the customer for each stage of the order
- Consider error flows and non-functional requirements as you see fit

## Deliverables

1. **System Diagram**
   - Draw the system diagram using an online tool:
     - [eraser.io](https://eraser.io)
     - [draw.io](http://draw.io)
     - [excalidraw.com](http://excalidraw.com)
   - Follow up with a few paragraphs or recorded Loom video explaining the design and reasoning

2. **REST API Design**
   - Design for the new endpoint(s)

3. **Implementation**
   - Write the main handler for the order creation flow in Node.js
   - Code should look "runnable" and demonstrate best practices
   - Full functionality not expected, but should be production-like

## Submission

Upload submission to: https://airtable.com/app178rO1gMGUtS06/pagwVVrib1YN89j7T/form

---

## Implementation Notes

### Phase 1: Local Stack Setup

- Build local stack with event bridge
- One microservice for orders with Swagger documentation
- Additional endpoints needed:
  - List of products
  - Product search functionality
- **Important:** Do not include total amount in request payload - this will be calculated in the backend

### Project Setup

- New folder structure to be determined
