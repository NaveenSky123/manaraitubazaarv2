import { useState, useMemo } from 'react';
import { X, Minus, Plus, Trash2, Calendar, Clock, CreditCard, Truck, MessageCircle, ExternalLink, ChevronDown, MapPin } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useAddress } from '@/hooks/useAddress';
import { useLocation } from '@/hooks/useLocation';
import { formatQuantity, calculateItemPrice, formatPrice, cn, generateOrderId, generateUPILink, generateWhatsAppMessage } from '@/lib/utils';
import { PaymentMode } from '@/types';
import { toast } from 'sonner';

interface CartSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddressClick: () => void;
}

const allTimeSlots = [
  { group: 'Morning (6 AM - 9 AM)', slots: [
    { label: '6:00 – 6:30 AM', hour: 6, minute: 0 },
    { label: '6:30 – 7:00 AM', hour: 6, minute: 30 },
    { label: '7:00 – 7:30 AM', hour: 7, minute: 0 },
    { label: '7:30 – 8:00 AM', hour: 7, minute: 30 },
    { label: '8:00 – 8:30 AM', hour: 8, minute: 0 },
    { label: '8:30 – 9:00 AM', hour: 8, minute: 30 },
  ]},
  { group: 'Evening (4 PM - 9 PM)', slots: [
    { label: '4:00 – 4:30 PM', hour: 16, minute: 0 },
    { label: '4:30 – 5:00 PM', hour: 16, minute: 30 },
    { label: '5:00 – 5:30 PM', hour: 17, minute: 0 },
    { label: '5:30 – 6:00 PM', hour: 17, minute: 30 },
    { label: '6:00 – 6:30 PM', hour: 18, minute: 0 },
    { label: '6:30 – 7:00 PM', hour: 18, minute: 30 },
    { label: '7:00 – 7:30 PM', hour: 19, minute: 0 },
    { label: '7:30 – 8:00 PM', hour: 19, minute: 30 },
    { label: '8:00 – 8:30 PM', hour: 20, minute: 0 },
    { label: '8:30 – 9:00 PM', hour: 20, minute: 30 },
  ]},
];

export function CartSheet({ isOpen, onClose, onAddressClick }: CartSheetProps) {
  const { items, updateQuantity, removeFromCart, getSubtotal, getDeliveryCharge, getGrandTotal, clearCart } = useCart();
  const { address, hasAddress } = useAddress();
  const { location, getGoogleMapsLink, requestLocation } = useLocation();
  
  const [deliveryDate, setDeliveryDate] = useState<'today' | 'tomorrow' | ''>('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode | ''>('');
  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [orderId] = useState(generateOrderId);

  // Get available time slots based on delivery date
  const availableTimeSlots = useMemo(() => {
    if (deliveryDate === 'tomorrow') {
      // All slots available for tomorrow
      return allTimeSlots;
    }
    
    if (deliveryDate === 'today') {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const currentTimeInMins = currentHour * 60 + currentMinute;
      
      // Show slots that are at least 30 mins from now
      // e.g., if it's 7:35 AM, show 8:00 AM onwards (slot must start >= current time + 30)
      return allTimeSlots.map(group => ({
        group: group.group,
        slots: group.slots.filter(slot => {
          const slotStartTime = slot.hour * 60 + slot.minute;
          return slotStartTime >= currentTimeInMins + 30;
        })
      })).filter(group => group.slots.length > 0);
    }
    
    return allTimeSlots;
  }, [deliveryDate]);

  const subtotal = getSubtotal();
  const deliveryCharge = getDeliveryCharge();
  const grandTotal = getGrandTotal();

  const upiAmount = paymentMode === 'cod' ? 20 : grandTotal;
  const paidAmount = paymentMode === 'cod' ? 20 : grandTotal;
  const remainingAmount = paymentMode === 'cod' ? grandTotal - 20 : 0;

  // Validation: all fields required + UPI transaction ID if payment selected
  const canOrder = useMemo(() => {
    const hasBasics = hasAddress && items.length > 0 && deliveryDate && deliveryTime && paymentMode;
    const hasValidTransaction = upiTransactionId.trim().length >= 6;
    return hasBasics && hasValidTransaction;
  }, [hasAddress, items.length, deliveryDate, deliveryTime, paymentMode, upiTransactionId]);

  // Get missing fields for user feedback
  const getMissingFields = () => {
    const missing: string[] = [];
    if (!hasAddress) missing.push('Address');
    if (items.length === 0) missing.push('Cart items');
    if (!deliveryDate) missing.push('Delivery date');
    if (!deliveryTime) missing.push('Time slot');
    if (!paymentMode) missing.push('Payment method');
    if (!upiTransactionId.trim() || upiTransactionId.trim().length < 6) missing.push('UPI Transaction ID');
    return missing;
  };

  // Reset time slot when date changes
  const handleDateChange = (date: 'today' | 'tomorrow') => {
    setDeliveryDate(date);
    setDeliveryTime(''); // Reset time slot when date changes
  };

  const handleWhatsAppClick = async () => {
    if (!canOrder || !address) return;

    // Request location if not already available
    let locationLink: string | null = null;
    if (location) {
      locationLink = getGoogleMapsLink();
    } else {
      const result = await requestLocation();
      if (result) {
        locationLink = `https://www.google.com/maps?q=${result.latitude},${result.longitude}`;
        toast.success('Location added to order!');
      }
    }

    const itemsList = items.map(item => ({
      name: item.product.name,
      quantity: formatQuantity(item.quantity, item.product.unit),
      price: calculateItemPrice(item.product.price, item.quantity, item.product.unit)
    }));

    const fullAddress = `${address.houseNo}, ${address.street}, ${address.village}, ${address.landMark}`;
    const deliveryDateText = deliveryDate === 'today' ? 'Today' : 'Tomorrow';

    const message = generateWhatsAppMessage(
      address.fullName,
      address.primaryMobile,
      address.alternateMobile || 'N/A',
      fullAddress,
      deliveryDateText,
      deliveryTime,
      '',
      itemsList,
      subtotal,
      deliveryCharge,
      paymentMode === 'cod' ? 'Cash on Delivery' : 'UPI (Full Payment)',
      paidAmount,
      remainingAmount,
      upiTransactionId.trim(),
      locationLink
    );

    const whatsappUrl = `https://wa.me/919494719306?text=${message}`;
    window.open(whatsappUrl, '_blank');
    
    toast.success('Order sent to WhatsApp!');
    clearCart();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 animate-fade-in">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-foreground/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Sheet */}
      <div className="absolute inset-0 top-12 bg-card rounded-t-3xl animate-slide-up shadow-float overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div>
            <h2 className="text-lg font-bold text-foreground">Your Cart</h2>
            <p className="text-xs text-muted-foreground">మీ కార్ట్</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-muted transition-all active:scale-90"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4">
              <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
                <Truck className="w-10 h-10 text-muted-foreground" />
              </div>
              <p className="text-lg font-semibold text-foreground">Cart is Empty</p>
              <p className="text-sm text-muted-foreground text-center mt-1">
                Add some fresh items to get started!
              </p>
            </div>
          ) : (
            <div className="p-4 space-y-6">
              {/* Cart Items */}
              <div className="space-y-3">
                {items.map((item) => {
                  const itemPrice = calculateItemPrice(item.product.price, item.quantity, item.product.unit);
                  return (
                    <div key={item.product.id} className="flex gap-3 p-3 bg-muted rounded-xl">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm text-foreground truncate">
                          {item.product.name}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          {formatPrice(item.product.price)} / {item.product.unit}
                        </p>
                        
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            onClick={() => {
                              if (item.quantity > item.product.minQuantity) {
                                updateQuantity(item.product.id, item.quantity - item.product.incrementBy);
                              }
                            }}
                            className="w-6 h-6 flex items-center justify-center rounded-full bg-card text-foreground"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-medium text-foreground min-w-[60px] text-center">
                            {formatQuantity(item.quantity, item.product.unit)}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.product.id, item.quantity + item.product.incrementBy)}
                            className="w-6 h-6 flex items-center justify-center rounded-full gradient-primary text-primary-foreground"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end justify-between">
                        <button
                          onClick={() => removeFromCart(item.product.id)}
                          className="p-1.5 rounded-full bg-destructive/10 text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-bold text-secondary">
                          {formatPrice(itemPrice)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Address Check */}
              {!hasAddress && (
                <div className="p-4 bg-secondary/10 rounded-xl border border-secondary/30">
                  <p className="text-sm text-foreground font-medium mb-2">
                    Add delivery address to continue
                  </p>
                  <button
                    onClick={onAddressClick}
                    className="w-full py-2.5 rounded-lg gradient-secondary text-secondary-foreground text-sm font-semibold transition-all active:scale-95"
                  >
                    Add Address
                  </button>
                </div>
              )}

               {/* Delivery Date */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">
                    Delivery Date / డెలివరీ తేదీ
                  </span>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => handleDateChange('today')}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-semibold text-sm transition-all",
                      deliveryDate === 'today'
                        ? "gradient-primary text-primary-foreground shadow-button"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => handleDateChange('tomorrow')}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-semibold text-sm transition-all",
                      deliveryDate === 'tomorrow'
                        ? "gradient-primary text-primary-foreground shadow-button"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    Tomorrow
                  </button>
                </div>
              </div>

              {/* Delivery Time - Dropdown */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">
                    Time Slot / సమయం
                  </span>
                </div>
                
                {!deliveryDate ? (
                  <p className="text-sm text-muted-foreground bg-muted p-3 rounded-xl">
                    Please select delivery date first
                  </p>
                ) : availableTimeSlots.length === 0 ? (
                  <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-xl">
                    No time slots available for today. Please select Tomorrow.
                  </p>
                ) : (
                  <div className="relative">
                    <select
                      value={deliveryTime}
                      onChange={(e) => setDeliveryTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-all text-sm appearance-none cursor-pointer"
                    >
                      <option value="">Select Time Slot</option>
                      {availableTimeSlots.map((group) => (
                        <optgroup key={group.group} label={group.group}>
                          {group.slots.map((slot) => (
                            <option key={slot.label} value={slot.label}>{slot.label}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Payment Instructions Note */}
              <div className="p-4 bg-secondary/15 rounded-xl border-2 border-secondary/40">
                <p className="text-sm font-bold text-secondary mb-3">
                  Payment Instructions / చెల్లింపు సూచనలు:
                </p>
                <div className="space-y-2 text-xs text-foreground">
                  <p>• If you choose <strong>Cash on Delivery</strong>, kindly pay ₹10 from the grand total to confirm your order and delivery.</p>
                  <p>• If you choose <strong>Pay Now</strong>, please pay the full grand total.</p>
                  <div className="mt-2 p-2 bg-primary/15 rounded-lg border border-primary/30">
                    <p className="font-semibold text-primary">Please share the payment screenshot on WhatsApp for order confirmation.</p>
                  </div>
                  <p className="font-semibold mt-2">Note:</p>
                  <p>In case of order cancellation, ₹10 will be charged as a confirmation fee and is non-refundable.</p>
                  <p className="text-muted-foreground">Thank you for your understanding.</p>
                </div>
                <div className="mt-4 pt-3 border-t border-secondary/30 space-y-2 text-xs text-foreground">
                  <p>• <strong>Cash on Delivery</strong> ఎంపిక చేసినట్లయితే, మీ ఆర్డర్ మరియు డెలివరీ కన్ఫర్మ్ చేయడానికి మొత్తం బిల్లులో నుంచి ₹10 చెల్లించాలి.</p>
                  <p>• <strong>Pay Now</strong> ఎంపిక చేసినట్లయితే, మొత్తం బిల్ మొత్తాన్ని పూర్తిగా చెల్లించాలి.</p>
                  <div className="mt-2 p-2 bg-primary/15 rounded-lg border border-primary/30">
                    <p className="font-semibold text-primary">ఆర్డర్ కన్ఫర్మేషన్ కోసం దయచేసి పేమెంట్ స్క్రీన్‌షాట్‌ను WhatsApp‌లో పంపించండి.</p>
                  </div>
                  <p className="font-semibold mt-2">గమనిక:</p>
                  <p>ఆర్డర్ రద్దు చేసిన సందర్భంలో, కన్ఫర్మేషన్ ఛార్జ్‌గా ₹10 వసూలు చేయబడుతుంది. ఈ మొత్తం తిరిగి ఇవ్వబడదు.</p>
                  <p className="text-muted-foreground">మీ సహకారానికి ధన్యవాదాలు.</p>
                </div>
              </div>

              {/* Price Summary */}
              <div className="p-4 bg-muted rounded-xl space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Items Total</span>
                  <span className="font-semibold text-foreground">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
                  <span className={cn(
                    "font-semibold",
                    deliveryCharge === 0 ? "text-available" : "text-foreground"
                  )}>
                    {deliveryCharge === 0 ? 'FREE' : formatPrice(deliveryCharge)}
                  </span>
                </div>
                <div className="pt-2 border-t border-border flex justify-between">
                  <span className="font-bold text-foreground">Grand Total</span>
                  <span className="font-bold text-lg text-primary">{formatPrice(grandTotal)}</span>
                </div>
                {subtotal < 100 && (
                  <p className="text-xs text-secondary text-center pt-2">
                    Add ₹{(100 - subtotal).toFixed(0)} more for FREE delivery!
                  </p>
                )}
              </div>

              {/* Payment Options */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-foreground">
                    Payment / చెల్లింపు
                  </span>
                </div>
                
                <div className="space-y-2">
                  <button
                    onClick={() => setPaymentMode('cod')}
                    className={cn(
                      "w-full p-4 rounded-xl text-left transition-all border-2",
                      paymentMode === 'cod'
                        ? "border-primary bg-primary/5"
                        : "border-border bg-muted"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                        paymentMode === 'cod' ? "border-primary" : "border-muted-foreground"
                      )}>
                        {paymentMode === 'cod' && (
                          <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground">Cash on Delivery</p>
                        <p className="text-xs text-muted-foreground">Pay when you receive</p>
                      </div>
                    </div>
                    {paymentMode === 'cod' && (
                      <p className="mt-2 text-xs text-secondary bg-secondary/10 p-2 rounded-lg">
                        ₹20 advance is required and is non-refundable
                      </p>
                    )}
                  </button>

                  <button
                    onClick={() => setPaymentMode('upi')}
                    className={cn(
                      "w-full p-4 rounded-xl text-left transition-all border-2",
                      paymentMode === 'upi'
                        ? "border-primary bg-primary/5"
                        : "border-border bg-muted"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                        paymentMode === 'upi' ? "border-primary" : "border-muted-foreground"
                      )}>
                        {paymentMode === 'upi' && (
                          <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground">Pay Now (UPI)</p>
                        <p className="text-xs text-muted-foreground">Pay full amount upfront</p>
                      </div>
                    </div>
                    {paymentMode === 'upi' && (
                      <p className="mt-2 text-xs text-primary bg-primary/10 p-2 rounded-lg">
                        ₹20 will be deducted if order is cancelled
                      </p>
                    )}
                  </button>
                </div>
              </div>

              {/* UPI Payment Button */}
              {paymentMode && (
                <a
                  href={generateUPILink(upiAmount, orderId)}
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-semibold text-sm gradient-secondary text-secondary-foreground shadow-button transition-all active:scale-95"
                >
                  <ExternalLink className="w-4 h-4" />
                  Pay {formatPrice(upiAmount)} via UPI
                </a>
              )}

              {/* UPI Transaction ID Input - Required after payment */}
              {paymentMode && (
                <div>
                  <label className="text-sm font-semibold text-foreground block mb-2">
                    UPI Transaction ID / ట్రాన్సాక్షన్ ID <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    value={upiTransactionId}
                    onChange={(e) => setUpiTransactionId(e.target.value)}
                    placeholder="Enter UPI Transaction ID (min 6 characters)"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-all text-sm"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Enter the transaction ID from your UPI payment confirmation
                  </p>
                </div>
              )}

              {/* Location Status */}
              {location && (
                <div className="p-3 bg-available/10 rounded-xl border border-available/30 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-available" />
                  <span className="text-sm text-foreground">Location added for delivery</span>
                </div>
              )}

              {/* WhatsApp Order Button */}
              <button
                onClick={handleWhatsAppClick}
                disabled={!canOrder}
                className={cn(
                  "w-full py-4 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-all",
                  canOrder
                    ? "gradient-success text-primary-foreground shadow-button active:scale-95"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                )}
              >
                <MessageCircle className="w-5 h-5" />
                Confirm Order on WhatsApp
              </button>

              {/* Missing fields feedback */}
              {!canOrder && (
                <div className="text-xs text-destructive text-center space-y-1">
                  <p className="font-medium">Missing: {getMissingFields().join(', ')}</p>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Safe area padding */}
        <div className="h-6" />
      </div>

    </div>
  );
}
