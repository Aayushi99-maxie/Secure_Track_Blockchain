"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  FaEthereum,
  FaUserCircle,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaShieldAlt,
  FaSearch,
  FaTruck,
  FaBox,
  FaIndustry,
  FaShoppingBag,
} from "react-icons/fa"
import { toast } from "sonner"
import { getSigner, getProvider } from "@/lib/web3Config"
import { ConnectButton } from "@/components/ConnectButton"
import * as ethers from "ethers"

// Define local address names
const LOCAL_ADDRESS_NAMES: { [address: string]: string } = {
  '0x287cc8656f4b5a159cc9a2960124d3345f4cd07c': 'Owner',
  '0x64b8fcab84cbf0a244e0c8c58390b3ed4c66336e': 'Manufacturer',
  '0x4c10596beb596bc218dfb897ff872fcdfbeab9aa': 'Deliverer',
  '0x8e08cdafeaa06aacc55f604a949f916f500230dd': 'Consumer',
};

export default function LandingPage() {
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null)
  const [ensName, setEnsName] = useState<string | null>(null)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const router = useRouter()

  const resolveEns = async (address: string) => {
    setEnsName(null); // Reset initially
    try {
        const provider = getProvider();
        if (!provider) return;

        const network = await provider.getNetwork();
        const chainId = network.chainId;
        const normalizedAddressLower = address.toLowerCase(); // Use lowercase for map lookup

        console.log(`Resolving name for ${address} on network ${chainId}`);

        if (chainId === 1337n) { // Local network
            const localName = LOCAL_ADDRESS_NAMES[normalizedAddressLower];
            if (localName) {
                console.log(`Found local name: ${localName}`);
                setEnsName(localName);
            } else {
                console.log(`Address not found in local names map.`);
            }
        } else { // Check for ENS on supported networks (e.g., Mainnet)
            const supportedEnsChainIds = [1n]; // Add other ENS chains if needed
            if (supportedEnsChainIds.includes(chainId)) {
                console.log(`Attempting ENS lookup on supported network ${chainId}...`);
                const name = await provider.lookupAddress(address);
                console.log(`ENS lookup result: ${name}`);
                setEnsName(name);
            } else {
                console.log(`Skipping ENS lookup on unsupported network ${chainId}.`);
            }
        }
    } catch (error) {
        console.error("Name resolution failed:", error);
        setEnsName(null); // Reset on error
    }
  };

  useEffect(() => {
    const initialize = async () => {
      try {
        const provider = getProvider();
        if (provider) {
          const accounts = await provider.send('eth_accounts', []);
          if (accounts.length > 0) {
            const address = (ethers as any).getAddress(accounts[0]);
            setConnectedAddress(address);
            await resolveEns(address);
            console.log("Wallet already connected:", address);
          } else {
             console.log("Wallet not connected on load");
          }
        }

        const ethereum = (window as any).ethereum;
        if (ethereum) {
          ethereum.on('accountsChanged', handleAccountsChanged);
          return () => {
            ethereum.removeListener('accountsChanged', handleAccountsChanged);
          };
        }

      } catch (error: any) {
        if (error.code === 'INVALID_ARGUMENT') {
            console.error("Invalid address format received from eth_accounts during initialization.");
            setConnectedAddress(null);
            setEnsName(null);
        } else {
            console.error("Initialization check failed:", error);
        }
      }
    }

    initialize()
  }, [])

  const handleAccountsChanged = async (accounts: string[]) => {
    if (accounts.length === 0) {
      console.log('Wallet disconnected');
      setConnectedAddress(null);
      setEnsName(null);
      toast.info("Wallet disconnected");
    } else {
      try {
          console.log('Wallet account changed:', accounts[0]);
          const address = (ethers as any).getAddress(accounts[0]);
          setConnectedAddress(address);
          await resolveEns(address);
          toast.success(`Connected to ${ensName || formatAddress(address)}`);
      } catch (error: any) {
           console.error("Failed to process account change:", error);
           toast.error("Failed to process account change. Invalid address?");
           setConnectedAddress(null);
           setEnsName(null);
      }
    }
  };

  const handleConnect = async (rawAddress: string) => {
    try {
        const address = (ethers as any).getAddress(rawAddress);
        setConnectedAddress(address);
        await resolveEns(address);
        console.log("Wallet connected via button:", address);
        toast.success(`Wallet connected: ${ensName || formatAddress(address)}`);
    } catch (error: any) {
        console.error("Failed to process connected address:", error);
        toast.error("Failed to process connected address. Invalid format?");
        setConnectedAddress(null);
        setEnsName(null);
    }
  };

  const handleConnectError = (error: Error) => {
    toast.error(`Connection failed: ${error.message}`);
  };

  const formatAddress = (address: string | null) => {
    if (!address) return "N/A"
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-blue-100 flex flex-col">
      <header className="bg-gradient-to-r from-slate-800 to-gray-700 text-white shadow-md sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold flex items-center">
            <FaShieldAlt className="mr-2" /> SecureTrack
          </Link>
          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/about" className="hover:text-gray-300">About</Link>
            <Link href="/manufacturer" className="hover:text-gray-300">Manufacturer</Link>
            <Link href="/delivery" className="hover:text-gray-300">Delivery</Link>
            <Link href="/consumer" className="hover:text-gray-300">Consumer</Link>
            {connectedAddress ? (
               <div className="flex items-center space-x-2 text-gray-300" title={connectedAddress}>
                 <FaUserCircle /> <span>{ensName || formatAddress(connectedAddress)}</span>
               </div>
            ) : (
              <ConnectButton 
                onConnect={handleConnect} 
                onError={handleConnectError}
              />
            )}
          </nav>
          <div className="md:hidden">
            <button onClick={() => setShowMobileMenu(!showMobileMenu)} className="text-white">
              {showMobileMenu ? <FaTimes size={24} /> : <FaBars size={24} />}
            </button>
          </div>
        </div>
        {showMobileMenu && (
          <div className="md:hidden bg-gray-700 p-4 absolute top-full left-0 w-full z-40">
            <nav className="flex flex-col space-y-3">
              <Link href="/manufacturer" className="hover:text-gray-300 block">Manufacturer</Link>
              <Link href="/delivery" className="hover:text-gray-300 block">Delivery</Link>
              <Link href="/consumer" className="hover:text-gray-300 block">Consumer</Link>
              <hr className="border-gray-600" />
              {connectedAddress ? (
                 <span className="text-gray-400 block py-2" title={connectedAddress}>Connected: {ensName || formatAddress(connectedAddress)}</span>
              ) : (
                 <ConnectButton 
                  onConnect={handleConnect} 
                  onError={handleConnectError} 
                  className="w-full"
                />
              )}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-grow">
        {/* Hero Section */}
        <section className="text-center py-20 md:py-32 bg-gradient-to-b from-blue-100 to-blue-200">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-800 mb-4 animate-fade-in">
              Welcome to SecureTrack
            </h1>
            <p className="text-lg md:text-xl text-gray-600 mb-8 max-w-3xl mx-auto animate-fade-in-delay">
              Ensuring product authenticity and transparent supply chains using blockchain technology.
            </p>
            {/* Optional: Add a button if needed, e.g., Learn More */} 
            {/* <Button size="lg" className="bg-blue-600 hover:bg-blue-700">Learn More</Button> */}
          </div>
        </section>

        {/* Features/Roles Section */} 
        <section className="py-16 md:py-24 bg-white">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-gray-800 mb-12">Platform Roles</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Manufacturer Card */} 
              <Link href="/manufacturer" className="block group">
                <div className="bg-gray-50 p-8 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 text-center border border-gray-200 group-hover:border-blue-300">
                  <FaIndustry className="text-4xl text-blue-600 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">Manufacturer</h3>
                  <p className="text-gray-600">Register products, manage inventory, and initiate secure shipments.</p>
                </div>
              </Link>

              {/* Delivery Partner Card */} 
              <Link href="/delivery" className="block group">
                <div className="bg-gray-50 p-8 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 text-center border border-gray-200 group-hover:border-green-300">
                  <FaTruck className="text-4xl text-green-600 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">Delivery Partner</h3>
                  <p className="text-gray-600">View assigned shipments, update statuses, and manage deliveries efficiently.</p>
                </div>
              </Link>

              {/* Consumer Card */} 
              <Link href="/consumer" className="block group">
                <div className="bg-gray-50 p-8 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 text-center border border-gray-200 group-hover:border-purple-300">
                  <FaShoppingBag className="text-4xl text-purple-600 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">Consumer</h3>
                  <p className="text-gray-600">Track your orders, verify product authenticity via QR scans.</p>
                </div>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */} 
      <footer className="bg-gray-800 text-white text-center p-6 mt-auto">
        <p className="text-sm">&copy; {new Date().getFullYear()} SecureTrack. All rights reserved.</p>
      </footer>
    </div>
  )
}
