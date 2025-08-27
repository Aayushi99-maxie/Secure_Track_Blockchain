// SPDX-License-Identifier: MIT
pragma solidity 0.8.9;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract SecureTrack is Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;

    Counters.Counter private _productIds;
    Counters.Counter private _shipmentIds;

    enum ShipmentStatus { Created, InTransit, Delivered, Rejected, Cancelled }
    enum ProductStatus { Created, Verified, Rejected }

    struct Product {
        uint256 id;
        string name;
        string description;
        address manufacturer;
        uint256 manufacturingTimestamp;
        ProductStatus status;
        string metadataURI;
        bool isActive;
    }

    struct Shipment {
        uint256 id;
        uint256[] productIds;
        address origin;
        address destination;
        address currentHolder;
        uint256 createdAt;
        uint256 updatedAt;
        ShipmentStatus status;
        string trackingNumber;
        bool isActive;
    }

    mapping(uint256 => Product) public products;
    mapping(uint256 => Shipment) public shipments;
    mapping(address => uint256[]) public manufacturerProducts;
    mapping(address => uint256[]) public consumerShipments;
    mapping(address => bool) public authorizedManufacturers;
    mapping(address => bool) public authorizedDeliverers;

    event ProductCreated(uint256 indexed productId, string name, address manufacturer);
    event ProductVerified(uint256 indexed productId, bool isVerified);
    event ShipmentCreated(uint256 indexed shipmentId, string trackingNumber);
    event ShipmentStatusUpdated(uint256 indexed shipmentId, ShipmentStatus status);
    event ManufacturerAuthorized(address indexed manufacturer);
    event DelivererAuthorized(address indexed deliverer);

    modifier onlyManufacturer() {
        require(authorizedManufacturers[msg.sender], "Only authorized manufacturers can call this");
        _;
    }

    modifier onlyDeliverer() {
        require(authorizedDeliverers[msg.sender], "Only authorized deliverers can call this");
        _;
    }

    modifier onlyActiveProduct(uint256 productId) {
        require(products[productId].isActive, "Product is not active");
        _;
    }

    modifier onlyActiveShipment(uint256 shipmentId) {
        require(shipments[shipmentId].isActive, "Shipment is not active");
        _;
    }

    constructor() {
        // No need to pass initial owner in v4.9.0
    }

    function authorizeManufacturer(address manufacturer) external onlyOwner {
        authorizedManufacturers[manufacturer] = true;
        emit ManufacturerAuthorized(manufacturer);
    }

    function authorizeDeliverer(address deliverer) external onlyOwner {
        authorizedDeliverers[deliverer] = true;
        emit DelivererAuthorized(deliverer);
    }

    function createProduct(
        string memory name,
        string memory description,
        string memory metadataURI
    ) external onlyManufacturer nonReentrant {
        _productIds.increment();
        uint256 newProductId = _productIds.current();

        products[newProductId] = Product({
            id: newProductId,
            name: name,
            description: description,
            manufacturer: msg.sender,
            manufacturingTimestamp: block.timestamp,
            status: ProductStatus.Created,
            metadataURI: metadataURI,
            isActive: true
        });

        manufacturerProducts[msg.sender].push(newProductId);
        emit ProductCreated(newProductId, name, msg.sender);
    }

    function verifyProduct(uint256 productId) external onlyOwner onlyActiveProduct(productId) {
        products[productId].status = ProductStatus.Verified;
        emit ProductVerified(productId, true);
    }

    function createShipment(
        uint256[] memory productIds,
        address destination,
        string memory trackingNumber
    ) external onlyManufacturer nonReentrant {
        require(productIds.length > 0, "Must include at least one product");
        
        for(uint256 i = 0; i < productIds.length; i++) {
            require(products[productIds[i]].isActive, "Product is not active");
            require(products[productIds[i]].manufacturer == msg.sender, "Not the product manufacturer");
        }

        _shipmentIds.increment();
        uint256 newShipmentId = _shipmentIds.current();

        shipments[newShipmentId] = Shipment({
            id: newShipmentId,
            productIds: productIds,
            origin: msg.sender,
            destination: destination,
            currentHolder: msg.sender,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            status: ShipmentStatus.Created,
            trackingNumber: trackingNumber,
            isActive: true
        });

        consumerShipments[destination].push(newShipmentId);
        emit ShipmentCreated(newShipmentId, trackingNumber);
    }

    function updateShipmentStatus(
        uint256 shipmentId,
        ShipmentStatus newStatus
    ) external onlyDeliverer onlyActiveShipment(shipmentId) {
        Shipment storage shipment = shipments[shipmentId];

        if (newStatus == ShipmentStatus.InTransit) {
            require(shipment.status == ShipmentStatus.Created, "Must be Created to move to InTransit");
            shipment.currentHolder = msg.sender;
        } else if (newStatus == ShipmentStatus.Delivered || newStatus == ShipmentStatus.Rejected) {
            require(shipment.currentHolder == msg.sender, "Only current holder can update status");
        }

        shipment.status = newStatus;
        shipment.updatedAt = block.timestamp;
        emit ShipmentStatusUpdated(shipmentId, newStatus);
    }

    function getManufacturerProducts(address manufacturer) external view returns (uint256[] memory) {
        return manufacturerProducts[manufacturer];
    }

    function getConsumerShipments(address consumer) external view returns (uint256[] memory) {
        return consumerShipments[consumer];
    }

    function getProduct(uint256 productId) external view returns (Product memory) {
        return products[productId];
    }

    function getShipment(uint256 shipmentId) external view returns (Shipment memory) {
        return shipments[shipmentId];
    }

    function getProductCounter() external view returns (uint256) {
        return _productIds.current();
    }

    function deactivateProduct(uint256 productId) external onlyOwner onlyActiveProduct(productId) {
        products[productId].isActive = false;
    }

    function deactivateShipment(uint256 shipmentId) external onlyOwner onlyActiveShipment(shipmentId) {
        shipments[shipmentId].isActive = false;
    }
} 