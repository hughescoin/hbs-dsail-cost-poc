import "./market.css";
export const metadata = {
  title: "Fold • Dumpling market",
  description:
    "Test a pricing and negotiation policy against a rival dumpling stall.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
