// The person's own Slack account (backend/src/modules/kohda-connect, my-slack): Settings › App connections › Slack.
import { apiGet, apiSend, useApiData } from "./apiData";

export type MySlack = {
  /** Kohda is connected to the Hub and switched on for this person. */
  on: boolean;
  available: boolean;
  /** The Slack workspaces an admin connected in Admin › Kohda. */
  workspaces: string[];
  connection?: { account: string; connectedAt: number; reconnect: boolean };
};

export const mySlackApi = {
  status: () => apiGet<MySlack>("/kohda-connect/my-slack"),
  /** Slack's Allow page; the browser goes there and comes back to Settings › App connections. */
  connectUrl: () => apiSend<{ url: string }>("POST", "/kohda-connect/my-slack").then(r => r.url),
  disconnect: () => apiSend<MySlack>("DELETE", "/kohda-connect/my-slack"),
};
export const useMySlack = () => useApiData("slack:mine", mySlackApi.status);
