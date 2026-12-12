import type {ReactNode} from 'react';
export const metadata={title:'MatchKaro | Sales desk',description:'Check a price match against public retailer evidence.'};
export default function RootLayout({children}:{children:ReactNode}){
  return <html lang="en"><body style={{margin:0}}>{children}</body></html>
}
