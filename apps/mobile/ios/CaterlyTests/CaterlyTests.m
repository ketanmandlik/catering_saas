#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

@interface CaterlyTests : XCTestCase
@end

@implementation CaterlyTests

- (void)testApplicationHasRootViewController
{
  id<UIApplicationDelegate> delegate = [UIApplication sharedApplication].delegate;
  XCTAssertNotNil(delegate.window.rootViewController);
}

@end
