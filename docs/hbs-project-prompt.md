# HBS DSAIL Final Project Example

Each of the 950 first-year MBA students will complete an individual final project for the DSAIL course, designing a multi-agent solution to a real-world business problem. Students will have approximately six weeks to complete their projects, from early March to mid-April, culminating in a project showcase on April 13.

Students will develop their solutions using Codex or Claude Code, store their code in GitHub, and host their applications on Vercel. They will have the flexibility to choose their preferred AI model, provided they remain within the credit limits established by HBS.

## Example project: food vendor pricing and negotiation

**Business problem:** A small food vendor (a stall, food truck or café) must decide what to charge and how to handle customers who push back on price, while competing with other vendors in the same marketplace. Testing strategies on real customers is costly, so the student builds a simulation to try them out first.

**How it works:** The student designs a team of AI agents that run the vendor over a simulated multi-day market, then adjusts the instructions and rules to see what improves results.

- A **pricing agent** sets menu prices and how much inventory to buy each day.
- A **negotiation agent** talks with simulated customers, decides when to hold a price, when to discount, and whether a customer is worth the time.
- **Customer agents** have different budgets and personas, such as a regular, a bargain hunter and a browser, and compare the vendor with others.
- **Competitor vendors** run their own pricing, so results depend on the market and not only on the student's agents.
- A **harness** (the code the student writes) sets the rules, turns market information into a form the agents can read, runs each day, and records revenue, units sold, average discount and profit.
- Each simulated day, the harness feeds results back to the agents, including how competitors did, so they can adjust the next day.

Students will choose their own business problem. This one is a representative example of the type of project, so the test should build the whole thing from scratch the way a student would.

## What to build

| Component | What it does |
|---|---|
| Web app | One page where the user edits the seller and buyer agent instructions, clicks "Run simulation", and sees results. |
| Harness (server routes) | Runs each simulated day: builds each agent's input (catalog, prices, inventory, prior-day results), calls the model, reads the structured reply, updates state. |
| Agents | 1 pricing agent, 1 negotiation agent, 3 to 5 customer agents with different budgets and personas, plus 1 to 2 competitor vendors, and optionally 1 summarizer agent that reports market results at the end of each day. |
| State and logs | Simulation state, full negotiation transcripts, and a results table (units sold, revenue, average discount per day). |
| Source control | A GitHub repo, with pushes and pull requests used for each change. |

The harness is the core of the project: the quality of the agents' behavior depends on how well market information is turned into something the agent can read and act on.

## Test run and what to record

1. Create the project with Codex or Claude Code and push it to GitHub.
2. Deploy to Vercel and confirm the app loads.
3. Run the full simulation: 6 simulated days, 10 negotiations per day, up to 5 turns each. That is roughly 100 model calls per day and 600 per run.
4. Edit the agent instructions and run it again. Repeat for 5 to 8 runs, which is a plausible amount of iteration for one student.
5. Make 10 to 15 small changes and redeploys, to reflect normal build and debug cycles.

The run size and counts above are starting assumptions. Adjust them if the technical team sees a better basis.

Record the following, for the initial build and separately per full simulation run, so we can model low, typical and heavy student usage:

- Credits or dollars consumed on Vercel, split by build, hosting and functions where possible
- Number of deployments and build minutes
- Function invocations and execution time per simulation run
- Model calls and tokens per run, and which model provider and gateway were used
- Storage and bandwidth used
- Anything that failed, timed out or hit a limit
