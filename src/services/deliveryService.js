const NodeGeocoder = require('node-geocoder');

class DeliveryService {
    constructor() {
        this.geocoder = NodeGeocoder({
            provider: 'openstreetmap'
        });

        // إحداثيات موقع السوبر ماركت (يجب تحديثها حسب الموقع الفعلي)
        this.storeLocation = {
            latitude: 33.5138,
            longitude: 36.2765,
            address: 'دمشق، سوريا'
        };

        // مناطق التوصيل المتاحة
        this.deliveryZones = [
            { name: 'المزة', maxDistance: 5, baseFee: 2000 },
            { name: 'أبو رمانة', maxDistance: 7, baseFee: 2500 },
            { name: 'الشعلان', maxDistance: 6, baseFee: 2200 },
            { name: 'القصاع', maxDistance: 8, baseFee: 2800 },
            { name: 'المالكي', maxDistance: 10, baseFee: 3000 }
        ];
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // نصف قطر الأرض بالكيلومترات
        const dLat = this.deg2rad(lat2 - lat1);
        const dLon = this.deg2rad(lon2 - lon1);
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        return distance;
    }

    deg2rad(deg) {
        return deg * (Math.PI/180);
    }

    async calculateDeliveryFee(destinationLat, destinationLon) {
        try {
            const distance = this.calculateDistance(
                this.storeLocation.latitude,
                this.storeLocation.longitude,
                destinationLat,
                destinationLon
            );

            const baseDeliveryFee = 2000;
            const perKmFee = 500;
            const maxDeliveryDistance = 15;

            if (distance > maxDeliveryDistance) {
                return {
                    canDeliver: false,
                    fee: 0,
                    distance: distance.toFixed(2),
                    message: {
                        ar: 'عذراً، موقعك خارج منطقة التوصيل المتاحة',
                        en: 'Sorry, your location is outside our delivery area'
                    }
                };
            }

            let deliveryFee = baseDeliveryFee;
            
            // إضافة رسوم حسب المسافة
            if (distance > 3) {
                deliveryFee += Math.ceil((distance - 3) * perKmFee);
            }

            // حساب الوقت المقدر للوصول
            const estimatedTime = this.calculateEstimatedDeliveryTime(distance);

            return {
                canDeliver: true,
                fee: deliveryFee,
                distance: distance.toFixed(2),
                estimatedTime,
                message: {
                    ar: `رسوم التوصيل: ${deliveryFee} ليرة سورية\nالمسافة: ${distance.toFixed(2)} كم\nوقت التوصيل المقدر: ${estimatedTime} دقيقة`,
                    en: `Delivery fee: ${deliveryFee} SYP\nDistance: ${distance.toFixed(2)} km\nEstimated delivery time: ${estimatedTime} minutes`
                }
            };
        } catch (error) {
            console.error('Error calculating delivery fee:', error);
            return {
                canDeliver: false,
                fee: 0,
                distance: 0,
                message: {
                    ar: 'حدث خطأ في حساب رسوم التوصيل',
                    en: 'Error calculating delivery fee'
                }
            };
        }
    }

    calculateEstimatedDeliveryTime(distance) {
        const baseTime = 20; // وقت أساسي بالدقائق
        const timePerKm = 3; // دقائق إضافية لكل كيلومتر
        
        return Math.ceil(baseTime + (distance * timePerKm));
    }

    async geocodeAddress(address) {
        try {
            const results = await this.geocoder.geocode(`${address}, دمشق, سوريا`);
            
            if (results && results.length > 0) {
                const result = results[0];
                return {
                    success: true,
                    latitude: result.latitude,
                    longitude: result.longitude,
                    formattedAddress: result.formattedAddress,
                    city: result.city || 'دمشق',
                    country: result.country || 'سوريا'
                };
            }
            
            return {
                success: false,
                message: {
                    ar: 'لم نتمكن من العثور على العنوان المحدد',
                    en: 'Could not find the specified address'
                }
            };
        } catch (error) {
            console.error('Geocoding error:', error);
            return {
                success: false,
                message: {
                    ar: 'حدث خطأ في البحث عن العنوان',
                    en: 'Error searching for address'
                }
            };
        }
    }

    validateDeliveryZone(latitude, longitude) {
        const distance = this.calculateDistance(
            this.storeLocation.latitude,
            this.storeLocation.longitude,
            latitude,
            longitude
        );

        const availableZone = this.deliveryZones.find(zone => distance <= zone.maxDistance);
        
        return {
            isValid: !!availableZone,
            zone: availableZone,
            distance: distance.toFixed(2)
        };
    }

    getAvailableDeliveryZones(language = 'ar') {
        const zones = this.deliveryZones.map(zone => ({
            name: zone.name,
            maxDistance: zone.maxDistance,
            baseFee: zone.baseFee,
            description: language === 'ar' 
                ? `${zone.name} - حتى ${zone.maxDistance} كم - ${zone.baseFee} ليرة`
                : `${zone.name} - Up to ${zone.maxDistance} km - ${zone.baseFee} SYP`
        }));

        return zones;
    }

    generateDeliveryTrackingCode() {
        const timestamp = Date.now().toString().slice(-6);
        const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        return `CRM${timestamp}${random}`;
    }

    async estimateDeliveryWindow(orderTime, distance) {
        const preparationTime = 15; // وقت تحضير الطلب بالدقائق
        const deliveryTime = this.calculateEstimatedDeliveryTime(distance);
        const totalTime = preparationTime + deliveryTime;

        const deliveryStart = new Date(orderTime.getTime() + (totalTime * 60000));
        const deliveryEnd = new Date(deliveryStart.getTime() + (15 * 60000)); // نافذة 15 دقيقة

        return {
            estimatedStart: deliveryStart,
            estimatedEnd: deliveryEnd,
            totalMinutes: totalTime,
            message: {
                ar: `وقت التوصيل المقدر: ${totalTime} دقيقة (${deliveryStart.toLocaleTimeString('ar-SY')} - ${deliveryEnd.toLocaleTimeString('ar-SY')})`,
                en: `Estimated delivery: ${totalTime} minutes (${deliveryStart.toLocaleTimeString('en-US')} - ${deliveryEnd.toLocaleTimeString('en-US')})`
            }
        };
    }
}

module.exports = DeliveryService;
