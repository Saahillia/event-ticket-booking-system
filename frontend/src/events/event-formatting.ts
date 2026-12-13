const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatTicketPrice(price: string): string {
  const [rupees, paise = ''] = price.split('.')
  return `${rupeeFormatter.format(BigInt(rupees))}.${paise.padEnd(2, '0')}`
}
