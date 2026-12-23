/** The one address that the internet knows: the load balancer in front of ingress-nginx. */
export const PUBLIC_IP = "203.0.113.10";
/** Of nodes and of the API server. */
export const nodeAddress = (index: number): string => `10.0.0.${10 + index}`;
/** The n-th pod address of a node. */
export const podAddress = (index: number, n: number): string => `10.244.${index}.${2 + (n % 253)}`;
export const API_ADDRESS = "10.96.0.1";
